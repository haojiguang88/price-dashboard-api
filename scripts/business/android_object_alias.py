#!/usr/bin/env python3
"""Merge Android phone objects that 长盛鸿 / 小鸽 spelled differently.

Canonical name is the 长盛鸿 spelling when one exists. Folding strips spaces,
Pro Max, GB suffix, and a leading brand so 小米17 Max and 小米17Max land together.
"""
import argparse
import json
import os
import re
import sqlite3
from collections import defaultdict
from pathlib import Path

ANDROID_CATEGORIES = (
    "华为",
    "小米",
    "红米",
    "荣耀",
    "OPPO",
    "VIVO",
    "iQOO",
    "一加",
    "三星",
    "真我",
)
BRAND_PREFIX = r"^(苹果|华为|小米|红米|荣耀|oppo|vivo|iqoo|realme|一加|三星|redmi)"
CSHRICH_SOURCE = "长盛鸿电子产品报价"

OBJECT_NAME_UPDATES = (
    ("price_records", "object_name", "category"),
    ("market_book_snapshots", "object_name", "category"),
    ("market_trades", "object_name", "category"),
    ("annual_plan_items", "object_name", "category"),
    ("buying_plans", "object_name", "category_name"),
    ("selling_plans", "object_name", "category_name"),
    ("positions", "object_name", "category_name"),
    ("ended_positions", "object_name", "category_name"),
    ("sell_records", "object_name", "category_name"),
    ("abnormal_monitor_reads", "object_name", "category_name"),
    ("category_profiles", "object_name", "category_name"),
    ("normalized_signal", "object_name", "category_name"),
    ("risk_check_records", "object_name", "category_name"),
    ("risk_reviews", "object_name", "category_name"),
    ("speculation_cycle_records", "object_name", "category_name"),
    ("follows", "object_name", "category_name"),
    ("source_mappings", "object_name", "category_name"),
    ("original_price_records", "object_name", "category_name"),
    ("product_archives", "object_name", "category_name"),
)


def fold_object_key(value):
    text = str(value or "").strip().lower()
    text = text.replace("（", "(").replace("）", ")")
    text = re.sub(r"\([^)]*\)", "", text)
    text = re.sub(r"pro\s*max", "promax", text)
    text = re.sub(r"[\s_／/\\-]+", "", text)
    text = re.sub(r"(?<=\d)\+(?=\d)", "", text)
    text = text.replace("gb", "g")
    text = re.sub(BRAND_PREFIX, "", text, flags=re.IGNORECASE)
    return text


def _table_exists(conn, table_name):
    row = conn.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        (table_name,),
    ).fetchone()
    return row is not None


def _columns(conn, table_name):
    return {row[1] for row in conn.execute(f"PRAGMA table_info({table_name})")}


def find_fold_matches(conn, category_id, desired_name):
    key = fold_object_key(desired_name)
    if not key:
        return []
    rows = conn.execute(
        """
        SELECT id, name, COALESCE(is_archived, 0) AS is_archived
        FROM objects
        WHERE category_id = ?
        ORDER BY CASE WHEN name = ? THEN 0 ELSE 1 END, id
        """,
        (category_id, desired_name),
    ).fetchall()
    return [row for row in rows if fold_object_key(row["name"]) == key]


def _retarget_object_name(conn, category_name, old_name, new_name):
    if old_name == new_name:
        return 0
    changed = 0
    for table, name_col, category_col in OBJECT_NAME_UPDATES:
        if not _table_exists(conn, table):
            continue
        cols = _columns(conn, table)
        if name_col not in cols:
            continue
        if category_col in cols:
            result = conn.execute(
                f"UPDATE {table} SET {name_col} = ? WHERE {category_col} = ? AND {name_col} = ?",
                (new_name, category_name, old_name),
            )
        else:
            result = conn.execute(
                f"UPDATE {table} SET {name_col} = ? WHERE {name_col} = ?",
                (new_name, old_name),
            )
        changed += result.rowcount or 0
    return changed


def _remap_variant_id(conn, old_variant_id, new_variant_id):
    for table in ("source_mappings", "original_price_records", "product_archives", "follows", "watchlist_items"):
        if not _table_exists(conn, table):
            continue
        cols = _columns(conn, table)
        if "variant_id" not in cols:
            continue
        if table == "follows":
            conn.execute(
                f"""
                DELETE FROM {table}
                WHERE variant_id = ?
                  AND EXISTS (
                    SELECT 1 FROM {table} kept
                    WHERE kept.variant_id = ?
                      AND kept.category_id = {table}.category_id
                      AND kept.object_id = {table}.object_id
                  )
                """,
                (old_variant_id, new_variant_id),
            )
        conn.execute(
            f"UPDATE {table} SET variant_id = ? WHERE variant_id = ?",
            (new_variant_id, old_variant_id),
        )


def merge_object_into(conn, category_name, canonical_id, canonical_name, alias_id, alias_name):
    alias_variants = conn.execute(
        "SELECT id, name FROM variants WHERE object_id = ?",
        (alias_id,),
    ).fetchall()
    for variant in alias_variants:
        existing = conn.execute(
            "SELECT id FROM variants WHERE object_id = ? AND name = ?",
            (canonical_id, variant["name"]),
        ).fetchone()
        if existing:
            _remap_variant_id(conn, variant["id"], existing["id"])
            conn.execute("DELETE FROM variants WHERE id = ?", (variant["id"],))
        else:
            conn.execute(
                "UPDATE variants SET object_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (canonical_id, variant["id"]),
            )

    if _table_exists(conn, "follows"):
        conn.execute(
            """
            DELETE FROM follows
            WHERE object_id = ?
              AND EXISTS (
                SELECT 1 FROM follows kept
                WHERE kept.object_id = ?
                  AND kept.category_id = follows.category_id
                  AND kept.variant_id = follows.variant_id
              )
            """,
            (alias_id, canonical_id),
        )
        conn.execute(
            "UPDATE follows SET object_id = ?, object_name = ? WHERE object_id = ?",
            (canonical_id, canonical_name, alias_id),
        )
    if _table_exists(conn, "watchlist_items"):
        conn.execute("UPDATE watchlist_items SET object_id = ? WHERE object_id = ?", (canonical_id, alias_id))
    if _table_exists(conn, "source_mappings"):
        conn.execute(
            "UPDATE source_mappings SET object_id = ?, object_name = ? WHERE object_id = ?",
            (canonical_id, canonical_name, alias_id),
        )
    if _table_exists(conn, "original_price_records"):
        conn.execute(
            "UPDATE original_price_records SET object_id = ?, object_name = ? WHERE object_id = ?",
            (canonical_id, canonical_name, alias_id),
        )
    if _table_exists(conn, "product_archives"):
        conn.execute(
            "UPDATE product_archives SET object_id = ?, object_name = ? WHERE object_id = ?",
            (canonical_id, canonical_name, alias_id),
        )

    _retarget_object_name(conn, category_name, alias_name, canonical_name)
    conn.execute("DELETE FROM objects WHERE id = ?", (alias_id,))


def rename_object(conn, category_name, object_id, old_name, new_name):
    conn.execute(
        "UPDATE objects SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (new_name, object_id),
    )
    if _table_exists(conn, "source_mappings"):
        conn.execute(
            "UPDATE source_mappings SET object_name = ? WHERE object_id = ?",
            (new_name, object_id),
        )
    _retarget_object_name(conn, category_name, old_name, new_name)


def resolve_canonical_object(conn, category_id, category_name, desired_name):
    """Reuse a fold-matched Android object and keep the 长盛鸿 spelling."""
    desired_name = str(desired_name or "").strip()
    if not desired_name:
        return None
    matches = find_fold_matches(conn, category_id, desired_name)
    exact = next((row for row in matches if row["name"] == desired_name), None)
    aliases = [row for row in matches if row["name"] != desired_name]
    if exact is None:
        if aliases:
            winner = aliases[0]
            rename_object(conn, category_name, winner["id"], winner["name"], desired_name)
            for extra in aliases[1:]:
                merge_object_into(conn, category_name, winner["id"], desired_name, extra["id"], extra["name"])
            return winner["id"]
        conn.execute(
            """
            INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            """,
            (category_id, desired_name),
        )
        row = conn.execute(
            "SELECT id FROM objects WHERE category_id = ? AND name = ?",
            (category_id, desired_name),
        ).fetchone()
        return row["id"] if row else None

    if int(exact["is_archived"] or 0) == 1:
        return exact["id"]
    for alias in aliases:
        merge_object_into(conn, category_name, exact["id"], desired_name, alias["id"], alias["name"])
    return exact["id"]


def _pick_canonical(names, csh_names, object_names):
    csh_hits = [name for name in names if name in csh_names]
    if csh_hits:
        in_objects = [name for name in csh_hits if name in object_names]
        return in_objects[0] if in_objects else csh_hits[0]
    in_objects = [name for name in names if name in object_names]
    return in_objects[0] if in_objects else names[0]


def merge_android_aliases(conn):
    placeholders = ",".join("?" for _ in ANDROID_CATEGORIES)
    objects = list(
        conn.execute(
            f"""
            SELECT c.name AS category, c.id AS category_id, o.id AS object_id, o.name AS object_name,
                   COALESCE(o.is_archived, 0) AS is_archived
            FROM objects o
            JOIN categories c ON c.id = o.category_id
            WHERE c.name IN ({placeholders})
            """,
            ANDROID_CATEGORIES,
        )
    )
    prices = list(
        conn.execute(
            f"""
            SELECT category, object_name, source
            FROM price_records
            WHERE category IN ({placeholders})
            GROUP BY category, object_name, source
            """,
            ANDROID_CATEGORIES,
        )
    )
    groups = defaultdict(lambda: {"object_rows": [], "price_names": set(), "csh_names": set()})
    for row in objects:
        key = (row["category"], fold_object_key(row["object_name"]))
        if not key[1]:
            continue
        groups[key]["object_rows"].append(row)
        groups[key]["price_names"].add(row["object_name"])
    for row in prices:
        key = (row["category"], fold_object_key(row["object_name"]))
        if not key[1]:
            continue
        groups[key]["price_names"].add(row["object_name"])
        if CSHRICH_SOURCE in str(row["source"] or ""):
            groups[key]["csh_names"].add(row["object_name"])

    merged = []
    renamed = []
    retargeted = []
    for (category, _key), payload in sorted(groups.items()):
        names = sorted(payload["price_names"] | {row["object_name"] for row in payload["object_rows"]})
        if len(names) < 2:
            continue
        object_by_name = {row["object_name"]: row for row in payload["object_rows"]}
        canonical_name = _pick_canonical(names, payload["csh_names"], set(object_by_name))
        category_id = next((row["category_id"] for row in payload["object_rows"]), None)
        if category_id is None:
            category_id = conn.execute(
                "SELECT id FROM categories WHERE name = ?",
                (category,),
            ).fetchone()
            category_id = category_id["id"] if category_id else None
        if category_id is None:
            continue
        canonical_row = object_by_name.get(canonical_name)
        if canonical_row is None:
            donor = next((row for row in payload["object_rows"] if not int(row["is_archived"] or 0)), None)
            donor = donor or (payload["object_rows"][0] if payload["object_rows"] else None)
            if donor is not None:
                rename_object(conn, category, donor["object_id"], donor["object_name"], canonical_name)
                renamed.append({"category": category, "from": donor["object_name"], "to": canonical_name})
                object_by_name[canonical_name] = {**dict(donor), "object_name": canonical_name, "name": canonical_name}
                object_by_name.pop(donor["object_name"], None)
                canonical_row = object_by_name[canonical_name]
            else:
                for name in names:
                    if name != canonical_name:
                        _retarget_object_name(conn, category, name, canonical_name)
                        retargeted.append({"category": category, "from": name, "to": canonical_name})
                continue

        canonical_id = canonical_row["object_id"]
        for name in names:
            if name == canonical_name:
                continue
            alias_row = object_by_name.get(name)
            if alias_row is not None:
                merge_object_into(
                    conn,
                    category,
                    canonical_id,
                    canonical_name,
                    alias_row["object_id"],
                    alias_row["object_name"],
                )
                merged.append({"category": category, "from": name, "to": canonical_name})
            else:
                _retarget_object_name(conn, category, name, canonical_name)
                retargeted.append({"category": category, "from": name, "to": canonical_name})
    return {"merged": merged, "renamed": renamed, "retargeted": retargeted}


def run(db_path, dry_run=False):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        report = merge_android_aliases(conn)
        if dry_run:
            conn.rollback()
        else:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return report


def main():
    parser = argparse.ArgumentParser(description="合并长盛鸿/小鸽安卓机重复对象名")
    parser.add_argument(
        "--db",
        default=os.environ.get("BUSINESS_DB_PATH")
        or str(Path(__file__).resolve().parents[2] / "data" / "price_dashboard_business_dev.db"),
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    report = run(args.db, args.dry_run)
    print(json.dumps({"success": True, "dry_run": args.dry_run, **report}, ensure_ascii=False))


if __name__ == "__main__":
    main()
