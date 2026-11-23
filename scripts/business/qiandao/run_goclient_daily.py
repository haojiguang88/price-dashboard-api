#!/usr/bin/env python3
"""Export enabled Qiandao mappings, fetch App book/curve, then import.

Reads source_mappings each run, so a newly enabled SKU is picked up next daily
pass: today's bid/ask plus any 365-day curve days that still have no ticks.
Does not overwrite existing prices. Interval is owned by qd_daily.sh (>=4s).
"""
import argparse
import fcntl
import json
import os
import platform
import signal
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

from export_spu_list import load_spus  # noqa: E402
from import_goclient_daily import import_day  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB = os.environ.get("BUSINESS_DB_PATH") or str(ROOT / "data" / "price_dashboard_business_dev.db")
DEFAULT_RUNTIME = ROOT / "runtime" / "qiandao-goclient"
HOME_GOCLIENT = Path.home() / "qiandao-app" / "goclient"
DAILY_SH = HERE / "goclient" / "qd_daily.sh"


def log(message):
    print(message, file=sys.stderr, flush=True)


def detect_client_name():
    system = platform.system()
    machine = platform.machine()
    if system == "Darwin" and machine == "arm64":
        return "qdclient_mac"
    if system == "Linux" and machine in ("x86_64", "amd64"):
        return "qdclient_linux_amd64"
    if system == "Linux" and machine in ("aarch64", "arm64"):
        return "qdclient_linux_arm64"
    return ""


def resolve_goclient_dir(explicit=None):
    candidates = []
    if explicit:
        candidates.append(Path(explicit).expanduser())
    env_dir = os.environ.get("QIANGDAO_GOCLIENT_DIR", "").strip()
    if env_dir:
        candidates.append(Path(env_dir).expanduser())
    candidates.append(DEFAULT_RUNTIME)
    candidates.append(HOME_GOCLIENT)
    client_name = detect_client_name()
    for path in candidates:
        if client_name and (path / client_name).is_file():
            return path
        if path.is_dir() and any(path.glob("qdclient_*")):
            return path
    return candidates[0]


def resolve_client(goclient_dir):
    env_client = os.environ.get("QIANGDAO_GOCLIENT_BIN", "").strip()
    if env_client:
        return Path(env_client).expanduser()
    name = detect_client_name()
    if name:
        candidate = goclient_dir / name
        if candidate.is_file():
            return candidate
    matches = sorted(path for path in goclient_dir.glob("qdclient_*") if path.is_file())
    return matches[0] if matches else goclient_dir / (name or "qdclient")


def write_spu_list(db_path, list_path):
    spus = load_spus(db_path)
    lines = ["# 千岛每日采集清单，格式: spuId 备注名", "# 由生意系统 source_mappings 生成"]
    seen = set()
    unique = []
    for item in spus:
        spu_id = item["spu_id"]
        if spu_id in seen:
            continue
        seen.add(spu_id)
        unique.append(item)
        label = " / ".join(
            part for part in (item["category"], item["object_name"], item["variant_name"] or item["external_name"]) if part
        )
        lines.append(f"{spu_id} {label}")
    list_path.parent.mkdir(parents=True, exist_ok=True)
    list_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return unique


def acquire_lock(lock_path):
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    handle = open(lock_path, "a+", encoding="utf-8")
    try:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError as exc:
        handle.close()
        raise RuntimeError("千岛日更已在运行，跳过本次") from exc
    handle.seek(0)
    handle.truncate()
    handle.write(str(os.getpid()))
    handle.flush()
    return handle


def run_fetch(goclient_dir, client, timeout_sec):
    if not DAILY_SH.is_file():
        raise RuntimeError(f"缺采集脚本：{DAILY_SH}")
    env = os.environ.copy()
    env["QD_HOME"] = str(goclient_dir)
    env["QD_CLIENT"] = str(client)
    proc = subprocess.Popen(
        ["bash", str(DAILY_SH)],
        cwd=str(goclient_dir),
        env=env,
        start_new_session=True,
    )

    def _stop(_signum, _frame):
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        raise RuntimeError("千岛日更被终止")

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    try:
        return_code = proc.wait(timeout=timeout_sec)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        raise RuntimeError(f"千岛采集超过 {timeout_sec} 秒")
    if return_code != 0:
        raise RuntimeError(f"千岛采集失败，退出码 {return_code}")


def latest_day_dir(data_root):
    days = sorted(path for path in data_root.iterdir() if path.is_dir() and path.name[:4].isdigit())
    if not days:
        raise RuntimeError(f"没有日目录：{data_root}")
    return days[-1]


def main():
    parser = argparse.ArgumentParser(description="千岛求购/365天线日更：导出映射、采集、导入")
    parser.add_argument("--db", default=DEFAULT_DB)
    parser.add_argument("--goclient-dir")
    parser.add_argument("--date", help="YYYY-MM-DD，默认取 data 下最新一天")
    parser.add_argument("--skip-fetch", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--timeout-sec", type=int, default=40 * 60)
    args = parser.parse_args()

    goclient_dir = resolve_goclient_dir(args.goclient_dir)
    client = resolve_client(goclient_dir)
    lock_handle = acquire_lock(goclient_dir / ".qd_daily.lock")
    try:
        spus = write_spu_list(args.db, goclient_dir / "spu_list.txt")
        if not spus:
            payload = {
                "success": True,
                "message": "千岛日更跳过：没有启用的千岛映射",
                "spu_count": 0,
                "bid_filled": 0,
                "curve_inserted": 0,
                "price_inserted": 0,
            }
            print(json.dumps(payload, ensure_ascii=False))
            return
        if not args.skip_fetch and not args.dry_run:
            if not client.is_file():
                raise RuntimeError(f"缺千岛客户端：{client}。请把对应平台二进制放到 {goclient_dir}")
            if not os.access(client, os.X_OK):
                raise RuntimeError(f"千岛客户端不可执行：{client}")
            log(f"fetch spus={len(spus)} dir={goclient_dir} client={client.name}")
            run_fetch(goclient_dir, client, args.timeout_sec)
        data_root = goclient_dir / "data"
        day_dir = data_root / args.date if args.date else latest_day_dir(data_root)
        results, skipped = import_day(args.db, day_dir, dry_run=args.dry_run)
        bid_filled = sum(1 for item in results if item.get("bid_qty"))
        curve_inserted = sum(item["curve_inserted"] for item in results)
        price_inserted = sum(item["price_inserted"] for item in results)
        prefix = "dry-run " if args.dry_run else ""
        payload = {
            "success": True,
            "message": (
                f"{prefix}千岛求购日更完成：映射 {len(spus)} 个，"
                f"导入 {len(results)} 个，求购 {bid_filled}，"
                f"曲线补 {curve_inserted} 天，缺日价补 {price_inserted}"
            ),
            "day": day_dir.name,
            "goclient_dir": str(goclient_dir),
            "spu_count": len(spus),
            "imported": len(results),
            "unmapped": skipped,
            "bid_filled": bid_filled,
            "curve_inserted": curve_inserted,
            "price_inserted": price_inserted,
            "dry_run": args.dry_run,
        }
        print(json.dumps(payload, ensure_ascii=False))
    except Exception as exc:
        payload = {
            "success": False,
            "message": f"千岛求购日更失败：{exc}",
        }
        print(json.dumps(payload, ensure_ascii=False))
        raise SystemExit(1) from exc
    finally:
        lock_handle.close()


if __name__ == "__main__":
    main()
