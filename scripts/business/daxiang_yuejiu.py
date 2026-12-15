#!/usr/bin/env python3
"""大象悦酒白酒行情日采。

公开 GET，无登录、无签名、无加密。失败必须明确报错，不要静默写空。
分类一律进「白酒」；对象用源站分类名（茅台/汾酒/五粮液…），变体用产品名。
日采不带 snapshot_id；历史回填用 snapshot_id 拉整版，不用 8 天 trend。
"""
import argparse
import json
import os
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path

import requests

SOURCE_KEY = "daxiang_yuejiu"
SOURCE_NAME = "大象悦酒"
CATEGORY_NAME = "白酒"
INDEX_URL = "https://yuejiu.jiubanjiuban.com/api/v1/product/index"
MIN_VALID_PRICE = 1  # 源站会用 1.00 占位停报，不当行情入库
DEFAULT_DB_PATH = (
    os.environ.get("BUSINESS_DB_PATH")
    or str(Path(__file__).resolve().parents[2] / "data" / "price_dashboard_business.db")
)
HEADERS = {
    "User-Agent": "Mozilla/5.0 MicroMessenger/8.0.62 MiniProgram",
    "x-api-key": "",
    "Accept": "application/json",
}


def parse_args():
    parser = argparse.ArgumentParser(description="大象悦酒白酒行情更新")
    parser.add_argument("--db", default=DEFAULT_DB_PATH)
    parser.add_argument("--fixture")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--backfill", action="store_true", help="按 snapshot_id 回填缺失日期的整版行情")
    parser.add_argument("--snapshot-id", dest="snapshot_id", help="只拉指定 snapshot_id 的整版")
    parser.add_argument("--since", default="", help="回填起始日期 YYYY-MM-DD（含）")
    parser.add_argument("--until", default="", help="回填截止日期 YYYY-MM-DD（含）")
    parser.add_argument("--limit", type=int, default=0, help="最多处理多少个缺失快照，0 表示不限制")
    parser.add_argument("--sleep", type=float, default=0.15, help="历史快照请求间隔秒")
    return parser.parse_args()


def load_payload(fixture_path, snapshot_id=None):
    if fixture_path:
        return json.loads(Path(fixture_path).read_text(encoding="utf-8"))
    params = {"keyword": ""}
    if snapshot_id not in (None, ""):
        params["snapshot_id"] = str(snapshot_id)
    response = requests.get(INDEX_URL, params=params, headers=HEADERS, timeout=40)
    if response.status_code != 200:
        raise RuntimeError(f"大象悦酒接口 HTTP {response.status_code}，不是 200")
    try:
        payload = response.json()
    except ValueError as exc:
        raise RuntimeError("大象悦酒接口不是 JSON") from exc
    return payload


def parse_payload(payload):
    if int(payload.get("code") or 0) != 200:
        raise RuntimeError(f"大象悦酒接口业务码 {payload.get('code')}，message={payload.get('message')}")
    data = payload.get("data")
    if not isinstance(data, dict):
        raise RuntimeError("大象悦酒接口缺少 data")
    return data


def snapshot_date_from_name(name):
    date = str(name or "").strip()[:10]
    if len(date) != 10 or date[4] != "-" or date[7] != "-":
        raise RuntimeError(f"大象悦酒 snapshot_time_name 无法取日期：{name or '(空)'}")
    return date


def snapshot_meta(data, snapshot_id=None):
    snapshots = data.get("snapshotList") or []
    if not snapshots:
        raise RuntimeError("大象悦酒行情没有 snapshotList")
    if snapshot_id not in (None, ""):
        sid = str(snapshot_id)
        match = next((item for item in snapshots if str(item.get("id") or "") == sid), None)
        if not match:
            raise RuntimeError(f"大象悦酒 snapshotList 没有 snapshot_id={sid}")
        snap = match
    else:
        snap = snapshots[0]
    name = str(snap.get("snapshot_time_name") or "").strip()
    return snapshot_date_from_name(name), name, str(snap.get("id") or "")


def unique_snapshots(data):
    """每天保留最新一版（snapshotList 默认新→旧），再按日期从旧到新。"""
    ordered = []
    seen = set()
    for item in data.get("snapshotList") or []:
        try:
            date = snapshot_date_from_name(item.get("snapshot_time_name"))
        except RuntimeError:
            continue
        if date in seen:
            continue
        seen.add(date)
        ordered.append({
            "id": str(item.get("id") or ""),
            "date": date,
            "name": str(item.get("snapshot_time_name") or "").strip(),
        })
    ordered.reverse()
    return [item for item in ordered if item["id"]]


def iter_products(data):
    categories = data.get("categoryList") or []
    if not categories:
        raise RuntimeError("大象悦酒行情 data.categoryList 为空")
    seen = {}
    products = []
    for category in categories:
        object_name = str(category.get("category_name") or category.get("name") or "").strip()
        if not object_name:
            continue
        for item in category.get("productList") or []:
            product_id = str(item.get("id") or "").strip()
            product_name = str(item.get("product_name") or item.get("name") or "").strip()
            if not product_id or not product_name:
                continue
            variant_name = product_name
            key = (object_name, product_name)
            if key in seen:
                variant_name = f"{product_name}#{product_id}"
            seen[key] = product_id
            raw_price = item.get("product_price") if item.get("product_price") not in (None, "") else item.get("price")
            try:
                price = float(raw_price)
            except (TypeError, ValueError):
                price = 0
            products.append({
                "product_id": product_id,
                "object_name": object_name,
                "variant_name": variant_name,
                "external_name": product_name,
                "price": price,
            })
    if not products:
        raise RuntimeError("大象悦酒行情没有有效产品")
    return products


def ensure_category(conn):
    conn.execute(
        """
        INSERT OR IGNORE INTO categories (name, created_at, updated_at)
        VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """,
        (CATEGORY_NAME,),
    )
    conn.execute(
        """
        UPDATE categories
        SET tracking_mode = 'active',
            is_archived = 0,
            archived_at = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE name = ?
        """,
        (CATEGORY_NAME,),
    )
    row = conn.execute("SELECT id, name FROM categories WHERE name = ?", (CATEGORY_NAME,)).fetchone()
    if not row:
        raise RuntimeError("无法创建白酒品类")
    return int(row["id"]), row["name"]


def ensure_object_variant(conn, category_id, object_name, variant_name):
    conn.execute(
        """
        INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """,
        (category_id, object_name),
    )
    conn.execute(
        """
        UPDATE objects
        SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE category_id = ? AND name = ?
        """,
        (category_id, object_name),
    )
    object_row = conn.execute(
        "SELECT id, name FROM objects WHERE category_id = ? AND name = ?",
        (category_id, object_name),
    ).fetchone()
    if not object_row:
        raise RuntimeError(f"无法创建对象 {object_name}")
    conn.execute(
        """
        INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """,
        (object_row["id"], variant_name),
    )
    conn.execute(
        """
        UPDATE variants
        SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE object_id = ? AND name = ?
        """,
        (object_row["id"], variant_name),
    )
    variant_row = conn.execute(
        "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
        (object_row["id"], variant_name),
    ).fetchone()
    if not variant_row:
        raise RuntimeError(f"无法创建变体 {object_name}/{variant_name}")
    return object_row, variant_row


def upsert_mapping(conn, category, object_row, variant_row, item):
    note = f"大象悦酒 {item['object_name']} / {item['external_name']}，external_key=产品 id {item['product_id']}。"
    meta = json.dumps({
        "product_id": item["product_id"],
        "category_name": item["object_name"],
        "product_name": item["external_name"],
    }, ensure_ascii=False)
    conn.execute(
        """
        INSERT OR IGNORE INTO source_mappings
          (source_key, source_name, external_key, external_name, external_meta_json,
           category_id, object_id, variant_id, category_name, object_name, variant_name,
           status, note, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enabled', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """,
        (
            SOURCE_KEY,
            SOURCE_NAME,
            item["product_id"],
            item["external_name"],
            meta,
            category[0],
            object_row["id"],
            variant_row["id"],
            category[1],
            object_row["name"],
            variant_row["name"],
            note,
        ),
    )
    conn.execute(
        """
        UPDATE source_mappings
        SET source_name = ?,
            external_name = ?,
            external_meta_json = ?,
            category_id = ?,
            object_id = ?,
            variant_id = ?,
            category_name = ?,
            object_name = ?,
            variant_name = ?,
            status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
            note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
            last_seen_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE source_key = ? AND external_key = ?
        """,
        (
            SOURCE_NAME,
            item["external_name"],
            meta,
            category[0],
            object_row["id"],
            variant_row["id"],
            category[1],
            object_row["name"],
            variant_row["name"],
            note,
            SOURCE_KEY,
            item["product_id"],
        ),
    )


def upsert_price(conn, price_date, object_name, variant_name, price):
    now = datetime.now().isoformat()
    existing = conn.execute(
        """
        SELECT id, price, COALESCE(note, '') AS note
        FROM price_records
        WHERE date = ?
          AND category = ?
          AND object_name = ?
          AND COALESCE(variant, '') = ?
          AND COALESCE(source, '') = ?
        ORDER BY id DESC
        LIMIT 1
        """,
        (price_date, CATEGORY_NAME, object_name, variant_name, SOURCE_NAME),
    ).fetchone()
    if existing is None:
        conn.execute(
            """
            INSERT INTO price_records
              (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, '', 'market_reference', ?, ?)
            """,
            (price_date, CATEGORY_NAME, object_name, variant_name, price, SOURCE_NAME, now, now),
        )
        return "insert"
    changed = float(existing["price"]) != float(price)
    note_dirty = str(existing["note"] or "").strip() != ""
    if not changed and not note_dirty:
        return "skip"
    conn.execute(
        """
        UPDATE price_records
        SET price = ?,
            source = ?,
            note = '',
            price_kind = 'market_reference',
            updated_at = ?
        WHERE id = ?
        """,
        (price, SOURCE_NAME, now, existing["id"]),
    )
    return "update" if changed else "skip"


def existing_price_dates(conn):
    rows = conn.execute(
        """
        SELECT DISTINCT date
        FROM price_records
        WHERE category = ?
          AND COALESCE(source, '') = ?
        """,
        (CATEGORY_NAME, SOURCE_NAME),
    )
    return {str(row["date"]) for row in rows}


def ingest_day(conn, data, snapshot_id=None, dry_run=False, known_objects=None):
    price_date, snapshot_name, sid = snapshot_meta(data, snapshot_id)
    products = iter_products(data)
    invalid_price = [item for item in products if not (item["price"] > MIN_VALID_PRICE)]
    valid_products = [item for item in products if item["price"] > MIN_VALID_PRICE]
    if not valid_products:
        raise RuntimeError(f"大象悦酒 {price_date} 行情没有有效价格")

    stats = {
        "price_date": price_date,
        "snapshot_time_name": snapshot_name,
        "snapshot_id": sid,
        "source_count": len(products),
        "matched_count": len(valid_products),
        "filtered_count": len(invalid_price),
        "inserted_count": 0,
        "updated_count": 0,
        "skipped_count": 0,
        "created_objects": 0,
    }
    if dry_run:
        stats["skipped_count"] = len(valid_products)
        return stats

    category = ensure_category(conn)
    if known_objects is None:
        known_objects = {
            row["name"]
            for row in conn.execute(
                "SELECT name FROM objects WHERE category_id = ?",
                (category[0],),
            )
        }
    for item in valid_products:
        created = item["object_name"] not in known_objects
        object_row, variant_row = ensure_object_variant(
            conn, category[0], item["object_name"], item["variant_name"]
        )
        if created:
            stats["created_objects"] += 1
            known_objects.add(item["object_name"])
        upsert_mapping(conn, category, object_row, variant_row, item)
        action = upsert_price(conn, price_date, object_row["name"], variant_row["name"], item["price"])
        if action == "insert":
            stats["inserted_count"] += 1
        elif action == "update":
            stats["updated_count"] += 1
        else:
            stats["skipped_count"] += 1
    return stats


def emit(payload, success=True, exit_code=0):
    payload = {"success": success, **payload}
    print(json.dumps(payload, ensure_ascii=False))
    raise SystemExit(exit_code)


def merge_stats(total, day_stats):
    for key in ("inserted_count", "updated_count", "skipped_count", "created_objects", "source_count", "matched_count", "filtered_count"):
        total[key] += day_stats[key]
    total["days"].append(day_stats["price_date"])
    if not total["first_date"] or day_stats["price_date"] < total["first_date"]:
        total["first_date"] = day_stats["price_date"]
    if not total["last_date"] or day_stats["price_date"] > total["last_date"]:
        total["last_date"] = day_stats["price_date"]
        total["price_date"] = day_stats["price_date"]
        total["snapshot_time_name"] = day_stats["snapshot_time_name"]
        total["snapshot_id"] = day_stats["snapshot_id"]


def select_backfill_targets(snapshots, have_dates, since="", until="", limit=0):
    in_range = []
    for item in snapshots:
        date = item["date"]
        if since and date < since:
            continue
        if until and date > until:
            continue
        in_range.append(item)
    missing = [item for item in in_range if item["date"] not in have_dates]
    targets = missing[:limit] if limit else missing
    return {
        "in_range": in_range,
        "missing": missing,
        "targets": targets,
        "skipped_existing": len(in_range) - len(missing),
    }


def main():
    args = parse_args()
    try:
        latest_payload = load_payload(args.fixture, None if args.backfill else args.snapshot_id)
        latest_data = parse_payload(latest_payload)

        if args.dry_run and not args.backfill:
            stats = ingest_day(None, latest_data, args.snapshot_id, dry_run=True)
            emit({
                "status": "success",
                "message": f"大象悦酒 {stats['price_date']} dry-run {stats['matched_count']} 条",
                **stats,
                "records": [],
            })

        conn = sqlite3.connect(args.db, timeout=60)
        conn.execute("PRAGMA busy_timeout = 60000")
        conn.row_factory = sqlite3.Row
        try:
            if args.backfill:
                snapshots = unique_snapshots(latest_data)
                if not snapshots:
                    raise RuntimeError("大象悦酒 snapshotList 为空，无法回填")
                have_dates = set() if args.dry_run else existing_price_dates(conn)
                selected = select_backfill_targets(
                    snapshots, have_dates, args.since, args.until, args.limit
                )
                targets = selected["targets"]
                latest_id = str((latest_data.get("snapshotList") or [{}])[0].get("id") or "")
                totals = {
                    "inserted_count": 0,
                    "updated_count": 0,
                    "skipped_count": 0,
                    "created_objects": 0,
                    "source_count": 0,
                    "matched_count": 0,
                    "filtered_count": 0,
                    "days": [],
                    "first_date": "",
                    "last_date": "",
                    "price_date": "",
                    "snapshot_time_name": "",
                    "snapshot_id": "",
                }
                known_objects = None
                fetched = 0
                for index, target in enumerate(targets):
                    if args.fixture:
                        if target["id"] != latest_id and target["date"] != snapshot_meta(latest_data)[0]:
                            continue
                        day_data = latest_data
                        snapshot_id = target["id"]
                    elif target["id"] == latest_id:
                        day_data = latest_data
                        snapshot_id = target["id"]
                    else:
                        day_data = parse_payload(load_payload(None, target["id"]))
                        snapshot_id = target["id"]
                        fetched += 1
                        if args.sleep and index < len(targets) - 1:
                            time.sleep(args.sleep)
                    print(
                        f"大象悦酒回填 {index + 1}/{len(targets)} {target['date']} snapshot_id={target['id']}",
                        file=sys.stderr,
                    )
                    day_stats = ingest_day(
                        conn, day_data, snapshot_id, dry_run=args.dry_run, known_objects=known_objects
                    )
                    if not args.dry_run:
                        conn.commit()
                    merge_stats(totals, day_stats)
                emit({
                    "status": "success",
                    "message": (
                        f"大象悦酒回填 {len(totals['days'])} 天"
                        f"{' ' + totals['first_date'] + ' ~ ' + totals['last_date'] if totals['days'] else ''}"
                        f"，写入 {totals['inserted_count']} 新增 / {totals['updated_count']} 更新 / {totals['skipped_count']} 未变"
                    ),
                    "backfill": True,
                    "snapshot_count": len(snapshots),
                    "missing_count": len(selected["missing"]),
                    "fetched_count": fetched,
                    "skipped_existing": selected["skipped_existing"],
                    "day_count": len(totals["days"]),
                    **{k: v for k, v in totals.items() if k != "days"},
                })

            stats = ingest_day(conn, latest_data, args.snapshot_id, dry_run=args.dry_run)
            conn.commit()
        finally:
            conn.close()

        emit({
            "status": "success",
            "message": (
                f"大象悦酒 {stats['price_date']} 写入 {stats['inserted_count']} 新增"
                f" / {stats['updated_count']} 更新 / {stats['skipped_count']} 未变"
            ),
            **stats,
        })
    except Exception as exc:
        emit({"status": "error", "message": str(exc)}, success=False, exit_code=1)


if __name__ == "__main__":
    main()
