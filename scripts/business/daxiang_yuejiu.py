#!/usr/bin/env python3
"""大象悦酒白酒行情日采。

公开 GET，无登录、无签名、无加密。失败必须明确报错，不要静默写空。
分类一律进「白酒」；对象用源站分类名（茅台/汾酒/五粮液…），变体用产品名。
"""
import argparse
import json
import os
import sqlite3
from datetime import datetime
from pathlib import Path

import requests

SOURCE_KEY = "daxiang_yuejiu"
SOURCE_NAME = "大象悦酒"
CATEGORY_NAME = "白酒"
INDEX_URL = "https://yuejiu.jiubanjiuban.com/api/v1/product/index"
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
    return parser.parse_args()


def load_payload(fixture_path):
    if fixture_path:
        return json.loads(Path(fixture_path).read_text(encoding="utf-8"))
    response = requests.get(INDEX_URL, params={"keyword": ""}, headers=HEADERS, timeout=40)
    if response.status_code != 200:
        raise RuntimeError(f"大象悦酒接口 HTTP {response.status_code}，不是 200")
    try:
        payload = response.json()
    except ValueError as exc:
        raise RuntimeError("大象悦酒接口不是 JSON") from exc
    return payload


def snapshot_date(data):
    snapshots = data.get("snapshotList") or []
    if not snapshots:
        raise RuntimeError("大象悦酒行情没有 snapshotList")
    name = str(snapshots[0].get("snapshot_time_name") or "").strip()
    date = name[:10]
    if len(date) != 10 or date[4] != "-" or date[7] != "-":
        raise RuntimeError(f"大象悦酒 snapshot_time_name 无法取日期：{name or '(空)'}")
    return date, name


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


def emit(payload, success=True, exit_code=0):
    payload = {"success": success, **payload}
    print(json.dumps(payload, ensure_ascii=False))
    raise SystemExit(exit_code)


def main():
    args = parse_args()
    try:
        payload = load_payload(args.fixture)
        if int(payload.get("code") or 0) != 200:
            raise RuntimeError(f"大象悦酒接口业务码 {payload.get('code')}，message={payload.get('message')}")
        data = payload.get("data")
        if not isinstance(data, dict):
            raise RuntimeError("大象悦酒接口缺少 data")
        price_date, snapshot_name = snapshot_date(data)
        products = iter_products(data)
        invalid_price = [item for item in products if not (item["price"] > 0)]
        valid_products = [item for item in products if item["price"] > 0]
        if not valid_products:
            raise RuntimeError("大象悦酒行情没有有效价格")

        inserted = updated = skipped = created_objects = 0
        if args.dry_run:
            emit({
                "status": "success",
                "message": f"大象悦酒 {price_date} dry-run {len(valid_products)} 条",
                "price_date": price_date,
                "snapshot_time_name": snapshot_name,
                "source_count": len(products),
                "matched_count": len(valid_products),
                "filtered_count": len(invalid_price),
                "inserted_count": 0,
                "updated_count": 0,
                "skipped_count": len(valid_products),
                "created_objects": 0,
                "records": [],
            })

        conn = sqlite3.connect(args.db)
        conn.row_factory = sqlite3.Row
        try:
            category = ensure_category(conn)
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
                    created_objects += 1
                    known_objects.add(item["object_name"])
                upsert_mapping(conn, category, object_row, variant_row, item)
                action = upsert_price(conn, price_date, object_row["name"], variant_row["name"], item["price"])
                if action == "insert":
                    inserted += 1
                elif action == "update":
                    updated += 1
                else:
                    skipped += 1
            conn.commit()
        finally:
            conn.close()

        emit({
            "status": "success",
            "message": f"大象悦酒 {price_date} 写入 {inserted} 新增 / {updated} 更新 / {skipped} 未变",
            "price_date": price_date,
            "snapshot_time_name": snapshot_name,
            "source_count": len(products),
            "matched_count": len(valid_products),
            "filtered_count": len(invalid_price),
            "inserted_count": inserted,
            "updated_count": updated,
            "skipped_count": skipped,
            "created_objects": created_objects,
        })
    except Exception as exc:
        emit({"status": "error", "message": str(exc)}, success=False, exit_code=1)


if __name__ == "__main__":
    main()
