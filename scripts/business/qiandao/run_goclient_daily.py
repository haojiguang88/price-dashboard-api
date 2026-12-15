#!/usr/bin/env python3
"""Export enabled Qiandao mappings, fetch App book/curve, then import.

Reads source_mappings each run, so a newly enabled SKU is picked up next daily
pass: today's bid/ask. The 365-day curve is fetched only for new SKUs that have
not been filled yet; existing history is never overwritten. Interval is owned
by qd_daily.sh (>=4s).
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

from export_spu_list import load_spus, spus_needing_curve  # noqa: E402
from import_goclient_daily import import_day  # noqa: E402
from sync_book_to_prod import load_bid_rows, push_rows  # noqa: E402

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


def running_on_production_server():
    return Path("/www/wwwroot/price-dashboard-api").exists()


def should_sync_prod(args):
    if args.dry_run or args.no_sync_prod:
        return False
    if args.sync_prod:
        return True
    env = str(os.environ.get("QIANGDAO_SYNC_PROD", "")).strip().lower()
    if env in {"0", "false", "no"}:
        return False
    if env in {"1", "true", "yes"}:
        return True
    return not running_on_production_server()


def sync_day_to_prod(db_path, date_text):
    rows = load_bid_rows(db_path, date_text)
    if not rows:
        return {"success": True, "message": f"千岛收购同步跳过：{date_text} 本地没有求购", "local_rows": 0}
    result = push_rows(rows, os.environ.get("QIANGDAO_PROD_SSH") or "zeshi-server",
                       "/www/wwwroot/price-dashboard-api/db/price_dashboard_prod.db")
    result["success"] = True
    result["local_rows"] = len(rows)
    result["message"] = (
        f"千岛收购已同步 {date_text}：本地 {len(rows)} 条，"
        f"生产更新 {result.get('updated', 0)}，新增 {result.get('inserted', 0)}"
    )
    return result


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


def _spu_label(item):
    return " / ".join(
        part for part in (item["category"], item["object_name"], item["variant_name"] or item["external_name"]) if part
    )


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
        lines.append(f"{spu_id} {_spu_label(item)}")
    list_path.parent.mkdir(parents=True, exist_ok=True)
    list_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    curve_items = spus_needing_curve(db_path, unique)
    curve_lines = [
        "# 只拉还没铺过历史的品。已有365天线或成交天数>=2 的不请求。",
        "# 由 run_goclient_daily 生成；空清单表示今夜无需拉曲线。",
    ]
    for item in curve_items:
        curve_lines.append(f"{item['spu_id']} {_spu_label(item)}")
    (list_path.parent / "spu_curve.txt").write_text("\n".join(curve_lines) + "\n", encoding="utf-8")
    return unique, curve_items


class AlreadyRunning(RuntimeError):
    def __init__(self, pid=None):
        self.pid = pid
        extra = f"（pid {pid}）" if pid else ""
        super().__init__(f"千岛日更已在运行{extra}，本次未重复启动")


def _read_lock_pid(lock_path):
    try:
        text = Path(lock_path).read_text(encoding="utf-8").strip()
        pid = int(text)
        return pid if pid > 0 else None
    except (OSError, ValueError):
        return None


def acquire_lock(lock_path):
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    handle = open(lock_path, "a+", encoding="utf-8")
    try:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError as exc:
        handle.close()
        raise AlreadyRunning(_read_lock_pid(lock_path)) from exc
    handle.seek(0)
    handle.truncate()
    handle.write(str(os.getpid()))
    handle.flush()
    return handle


def already_running_payload(exc):
    return {
        "success": True,
        "skipped": True,
        "already_running": True,
        "pid": exc.pid,
        "message": f"{exc}。等当前这次跑完即可，不用再点。",
    }


RATE_LIMIT_STOP = 75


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
    if return_code == 0:
        return "ok"
    if return_code == RATE_LIMIT_STOP:
        log("fetch stopped after 405 backoff")
        return "rate_limited"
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
    parser.add_argument("--sync-prod", action="store_true")
    parser.add_argument("--no-sync-prod", action="store_true")
    parser.add_argument("--timeout-sec", type=int, default=90 * 60)
    args = parser.parse_args()

    goclient_dir = resolve_goclient_dir(args.goclient_dir)
    client = resolve_client(goclient_dir)
    try:
        lock_handle = acquire_lock(goclient_dir / ".qd_daily.lock")
    except AlreadyRunning as running:
        print(json.dumps(already_running_payload(running), ensure_ascii=False))
        return
    try:
        spus, curve_spus = write_spu_list(args.db, goclient_dir / "spu_list.txt")
        if not spus:
            payload = {
                "success": True,
                "message": "千岛日更跳过：没有启用的千岛映射",
                "spu_count": 0,
                "bid_filled": 0,
                "curve_fetch_count": 0,
                "curve_inserted": 0,
                "price_inserted": 0,
                "source_count": 0,
                "matched_count": 0,
                "inserted": 0,
                "updated": 0,
                "skipped": 0,
            }
            print(json.dumps(payload, ensure_ascii=False))
            return
        stopped_by_405 = False
        if not args.skip_fetch and not args.dry_run:
            if not client.is_file():
                raise RuntimeError(f"缺千岛客户端：{client}。请把对应平台二进制放到 {goclient_dir}")
            if not os.access(client, os.X_OK):
                raise RuntimeError(f"千岛客户端不可执行：{client}")
            log(f"fetch spus={len(spus)} curve={len(curve_spus)} dir={goclient_dir} client={client.name}")
            stopped_by_405 = run_fetch(goclient_dir, client, args.timeout_sec) == "rate_limited"
        data_root = goclient_dir / "data"
        day_dir = data_root / args.date if args.date else latest_day_dir(data_root)
        results, skipped = import_day(args.db, day_dir, dry_run=args.dry_run)
        bid_filled = sum(1 for item in results if item.get("bid_qty"))
        curve_inserted = sum(item["curve_inserted"] for item in results)
        price_inserted = sum(item["price_inserted"] for item in results)
        prefix = "dry-run " if args.dry_run else ""
        stop_note = "收购接口405已停止后续请求。" if stopped_by_405 else ""
        payload = {
            "success": True,
            "message": (
                f"{prefix}{stop_note}千岛求购日更完成：映射 {len(spus)} 个，"
                f"导入 {len(results)} 个，求购 {bid_filled}，"
                f"拉曲线 {len(curve_spus)} 个新品，曲线补 {curve_inserted} 天，缺日价补 {price_inserted}"
            ),
            "day": day_dir.name,
            "goclient_dir": str(goclient_dir),
            "spu_count": len(spus),
            "imported": len(results),
            "unmapped": skipped,
            "bid_filled": bid_filled,
            "curve_fetch_count": len(curve_spus),
            "curve_inserted": curve_inserted,
            "price_inserted": price_inserted,
            "source_count": len(spus),
            "matched_count": len(results),
            "inserted": price_inserted + curve_inserted,
            "updated": bid_filled,
            "skipped": max(0, len(results) - bid_filled),
            "stopped_by_405": stopped_by_405,
            "dry_run": args.dry_run,
        }
        if should_sync_prod(args):
            try:
                sync_result = sync_day_to_prod(args.db, day_dir.name)
                payload["prod_sync"] = sync_result
                payload["message"] = f"{payload['message']}。{sync_result.get('message')}"
            except Exception as sync_exc:
                payload["prod_sync"] = {"success": False, "message": str(sync_exc)}
                payload["message"] = f"{payload['message']}。同步生产失败：{sync_exc}"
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
