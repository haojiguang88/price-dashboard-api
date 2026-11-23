#!/usr/bin/env python3
"""Import one goclient daily folder into market_book + gap-fill market_trades.

Reads ~/qiandao-app/goclient/data/YYYY-MM-DD/<spuId>/{buy,sell,curve365}.json.
Only mapped qiandao_popmart SKUs are written. Existing tick trades for a day
are kept; the 365-day curve only fills dates that currently have no trades.
Today's price_records are not overwritten.
"""
import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from qiandao_book import (  # noqa: E402
    SOURCE_KEY,
    _as_int,
    _as_number,
    book_from_stock_summaries,
    parse_price_line,
    shanghai_now_iso,
    upsert_market_book,
)

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB = os.environ.get("BUSINESS_DB_PATH") or str(ROOT / "data" / "price_dashboard_business_dev.db")
DEFAULT_DATA = Path.home() / "qiandao-app" / "goclient" / "data"


def load_json(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def load_mappings(db_path):
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        rows = conn.execute(
            """
            SELECT external_key, category_name, object_name, COALESCE(variant_name, '') AS variant_name,
                   COALESCE(external_name, '') AS external_name
            FROM source_mappings
            WHERE source_key = ? AND status = 'enabled'
            """,
            (SOURCE_KEY,),
        ).fetchall()
    finally:
        conn.close()
    mapping = {}
    for row in rows:
        spu_id = str(row["external_key"] or "").strip()
        if spu_id:
            mapping[spu_id] = dict(row)
    return mapping


def flash_from_selling(payload):
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, dict):
        return {}
    items = data.get("hostItems") or []
    if not items or not isinstance(items[0], dict):
        return {}
    host = items[0]
    seller = host.get("seller") if isinstance(host.get("seller"), dict) else {}
    qty = _as_int(host.get("count"))
    price = _as_number(host.get("minPrice") or host.get("discountPrice"))
    if qty is None and price is None:
        return {}
    return {
        "min_price": price,
        "selling_qty": qty,
        "shop_name": str(seller.get("nickname") or "").strip(),
    }


def existing_flash(db_path, record, date_text):
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        row = conn.execute(
            """
            SELECT flash_min_price, flash_selling_qty, avg_deal_price
            FROM market_book_snapshots
            WHERE source_key = ? AND category = ? AND object_name = ?
              AND COALESCE(variant, '') = ? AND date = ?
            """,
            (SOURCE_KEY, record["category"], record["object"], record["variant"], date_text),
        ).fetchone()
    finally:
        conn.close()
    if not row:
        return {}
    flash_min, flash_qty, avg_deal = row
    flash = {}
    if flash_min is not None or flash_qty is not None:
        flash = {"min_price": flash_min, "selling_qty": flash_qty}
    return {"flash": flash, "avg_deal_price": avg_deal}


def day_has_trades(conn, record, day):
    row = conn.execute(
        """
        SELECT COUNT(*) FROM market_trades
        WHERE source_key = ? AND category = ? AND object_name = ?
          AND COALESCE(variant, '') = ? AND trade_date = ?
        """,
        (SOURCE_KEY, record["category"], record["object"], record["variant"], day),
    ).fetchone()
    return int(row[0] or 0) > 0


def insert_curve_trades(db_path, record, spu_id, rows, dry_run):
    inserted = 0
    skipped = 0
    now = shanghai_now_iso()
    conn = sqlite3.connect(db_path)
    try:
        for item in rows:
            day = item["date"]
            if day_has_trades(conn, record, day):
                skipped += 1
                continue
            if dry_run:
                inserted += 1
                continue
            conn.execute(
                """
                INSERT INTO market_trades
                  (external_id, category, object_name, variant, source_key,
                   traded_at, trade_date, price, qty, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(external_id) DO UPDATE SET
                   price = excluded.price,
                   qty = excluded.qty,
                   updated_at = excluded.updated_at
                """,
                (
                    f"qiandao:curve365|{spu_id}|{day}",
                    record["category"],
                    record["object"],
                    record["variant"],
                    SOURCE_KEY,
                    f"{day}T23:59:00+08:00",
                    day,
                    item["price"],
                    item["qty"],
                    now,
                    now,
                ),
            )
            inserted += 1
        if not dry_run:
            conn.commit()
    finally:
        conn.close()
    return inserted, skipped


def backfill_missing_prices(db_path, record, rows, dry_run):
    inserted = 0
    skipped = 0
    now = shanghai_now_iso()
    conn = sqlite3.connect(db_path)
    try:
        has_price_kind = "price_kind" in {
            column[1] for column in conn.execute("PRAGMA table_info(price_records)").fetchall()
        }
        for item in rows:
            day = item["date"]
            existing = conn.execute(
                """
                SELECT id FROM price_records
                WHERE date = ? AND category = ? AND object_name = ?
                  AND COALESCE(variant, '') = ?
                LIMIT 1
                """,
                (day, record["category"], record["object"], record["variant"]),
            ).fetchone()
            if existing:
                skipped += 1
                continue
            if dry_run:
                inserted += 1
                continue
            if has_price_kind:
                conn.execute(
                    """
                    INSERT INTO price_records
                      (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'avg_deal', ?, ?)
                    """,
                    (
                        day,
                        record["category"],
                        record["object"],
                        record["variant"],
                        item["price"],
                        "千岛泡泡玛特",
                        "",
                        now,
                        now,
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO price_records
                      (date, category, object_name, variant, price, source, note, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        day,
                        record["category"],
                        record["object"],
                        record["variant"],
                        item["price"],
                        "千岛泡泡玛特",
                        "",
                        now,
                        now,
                    ),
                )
            inserted += 1
        if not dry_run:
            conn.commit()
    finally:
        conn.close()
    return inserted, skipped


def import_spu(db_path, date_text, spu_dir, mapping, dry_run):
    spu_id = spu_dir.name
    buy = load_json(spu_dir / "buy.json")
    sell = load_json(spu_dir / "sell.json")
    selling = load_json(spu_dir / "selling.json")
    curve = parse_price_line(load_json(spu_dir / "curve365.json"))
    record = {
        "category": mapping["category_name"],
        "object": mapping["object_name"],
        "variant": mapping["variant_name"] or "",
        "price_date": date_text,
    }
    book = book_from_stock_summaries(buy, sell)
    flash = flash_from_selling(selling)
    preserved = existing_flash(db_path, record, date_text)
    if flash:
        book["flash"] = flash
    elif preserved.get("flash"):
        book["flash"] = preserved["flash"]
    if preserved.get("avg_deal_price") is not None:
        book["avg_deal_price"] = preserved["avg_deal_price"]
    book_summary = upsert_market_book(db_path, record, book, dry_run=dry_run)
    curve_inserted, curve_skipped = insert_curve_trades(
        db_path, record, spu_id, curve["rows"], dry_run
    )
    price_rows = list(curve["rows"])
    today_price = book_summary.get("flash_min_price") or book_summary.get("bid_price")
    if today_price is not None and not any(item["date"] == date_text for item in price_rows):
        price_rows.append({"date": date_text, "price": today_price})
    price_inserted, price_skipped = backfill_missing_prices(
        db_path, record, price_rows, dry_run
    )
    return {
        "spu_id": spu_id,
        "name": f"{record['category']} / {record['object']} / {record['variant']}".strip(" /"),
        "curve_name": curve.get("name") or "",
        "bid_qty": book_summary.get("bid_qty"),
        "bid_price": book_summary.get("bid_price"),
        "ask_qty": book_summary.get("ask_qty"),
        "curve_days": len(curve["rows"]),
        "curve_inserted": curve_inserted,
        "curve_skipped": curve_skipped,
        "price_inserted": price_inserted,
        "price_skipped": price_skipped,
    }


def import_day(db_path, day_dir, dry_run=False):
    date_text = day_dir.name
    mappings = load_mappings(db_path)
    results = []
    skipped = []
    for spu_dir in sorted(path for path in day_dir.iterdir() if path.is_dir()):
        mapping = mappings.get(spu_dir.name)
        if not mapping:
            skipped.append(spu_dir.name)
            continue
        results.append(import_spu(db_path, date_text, spu_dir, mapping, dry_run))
    return results, skipped


def main():
    parser = argparse.ArgumentParser(description="导入千岛 goclient 日目录的求购、在售和365天曲线")
    parser.add_argument("--db", default=DEFAULT_DB)
    parser.add_argument("--data-dir", default=str(DEFAULT_DATA))
    parser.add_argument("--date", help="YYYY-MM-DD，默认取 data 下最新一天")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    data_root = Path(args.data_dir)
    if args.date:
        day_dir = data_root / args.date
    else:
        days = sorted(path for path in data_root.iterdir() if path.is_dir() and path.name[:4].isdigit())
        if not days:
            raise SystemExit(f"没有日目录：{data_root}")
        day_dir = days[-1]
    if not day_dir.is_dir():
        raise SystemExit(f"日目录不存在：{day_dir}")
    results, skipped = import_day(args.db, day_dir, dry_run=args.dry_run)
    bid_filled = sum(1 for item in results if item.get("bid_qty"))
    curve_inserted = sum(item["curve_inserted"] for item in results)
    price_inserted = sum(item["price_inserted"] for item in results)
    prefix = "dry-run " if args.dry_run else ""
    print(f"{prefix}day={day_dir.name} spus={len(results)} skipped_unmapped={len(skipped)}")
    print(f"{prefix}bid_filled={bid_filled} curve_days_inserted={curve_inserted} prices_inserted={price_inserted}")
    for item in results:
        print(
            f"  {item['spu_id']} {item['name']} bid={item['bid_qty']}@{item['bid_price']} "
            f"curve+{item['curve_inserted']}/{item['curve_days']}"
        )
    if skipped:
        print("unmapped:", ", ".join(skipped))


if __name__ == "__main__":
    main()
