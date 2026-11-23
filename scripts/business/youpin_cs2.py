#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""悠悠有品 CS2 流通款日更：在售底价、求购顶、在售/求购件数。

只读采集。凭证只读环境变量 YOUPIN_TOKEN。SKU 按 template + 磨损档，不接贴纸唯一件。
最后一行 stdout 输出任务中心 JSON。
"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from qiandao_book import choose_display_price, shanghai_today, upsert_market_book
from source_mappings import (
    load_enabled_source_mappings,
    mark_source_mapping_errors,
    mark_source_mappings_matched,
    mark_source_mappings_seen,
    mark_source_run_error,
)

CATEGORY_NAME = "CS2饰品"
SOURCE_KEY = "youpin_cs2"
SOURCE_NAME = "悠悠有品"
GAME_ID = "730"
DEFAULT_INTERVAL_SEC = 4.0
TEMPLATE_SEARCH_URL = "https://pc-api.youpin898.com/api/homepage/pc/goods/market/querySaleTemplate"
PURCHASE_URL = "https://pc-api.youpin898.com/api/youpin/bff/trade/purchase/order/getTemplatePurchaseOrderListPC"
DEFAULT_DB_PATH = (
    os.environ.get("BUSINESS_DB_PATH")
    or str(Path(__file__).resolve().parents[2] / "data" / "price_dashboard_business.db")
)

SOURCE_TARGETS = [
    {"object": "Fever 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Fever Case"},
    {"object": "Gallery 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Gallery Case"},
    {"object": "Kilowatt 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Kilowatt Case"},
    {"object": "Revolution 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Revolution Case"},
    {"object": "梦魇武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Dreams & Nightmares Case"},
    {"object": "AK-47 红线", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Redline (Field-Tested)"},
    {"object": "AK-47 传承", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Inheritance (Field-Tested)"},
    {"object": "AK-47 石板", "variant": "略有磨损", "kind": "skin", "market_hash_name": "AK-47 | Slate (Minimal Wear)"},
    {"object": "AWP Duality", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AWP | Duality (Field-Tested)"},
    {"object": "AWP 彩色色散", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AWP | Chromatic Aberration (Field-Tested)"},
    {"object": "M4A1-S 黑莲花", "variant": "久经沙场", "kind": "skin", "market_hash_name": "M4A1-S | Black Lotus (Field-Tested)"},
    {"object": "USP-S Printstream", "variant": "久经沙场", "kind": "skin", "market_hash_name": "USP-S | Printstream (Field-Tested)"},
    {"object": "沙漠之鹰 Printstream", "variant": "久经沙场", "kind": "skin", "market_hash_name": "Desert Eagle | Printstream (Field-Tested)"},
    {"object": "格洛克 水灵", "variant": "久经沙场", "kind": "skin", "market_hash_name": "Glock-18 | Water Elemental (Field-Tested)"},
    {
        "object": "Austin 2025 挑战组印花胶囊",
        "variant": "原盒",
        "kind": "capsule",
        "market_hash_name": "Austin 2025 Contenders Sticker Capsule",
    },
]


class YoupinError(Exception):
    """只包含可以安全打印的错误。"""


def as_number(value):
    if value is None or value == "":
        return None
    text = str(value).replace(",", "").replace("¥", "").replace("￥", "").strip()
    if not text:
        return None
    try:
        number = float(text)
    except (TypeError, ValueError):
        return None
    if number != number:
        return None
    return number


def as_int(value):
    number = as_number(value)
    if number is None:
        return None
    return int(number)


def emit(payload: dict[str, Any], exit_code: int = 0) -> int:
    print(json.dumps(payload, ensure_ascii=False), flush=True)
    return exit_code


def read_token() -> str:
    return str(os.environ.get("YOUPIN_TOKEN") or os.environ.get("YOUPIN_AUTHORIZATION") or "").strip()


def youpin_headers(token: str) -> dict[str, str]:
    version = str(os.environ.get("YOUPIN_APP_VERSION") or "5.26.0").strip() or "5.26.0"
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Accept-Encoding": "identity",
        "Accept-Language": "zh-CN,zh;q=0.9",
        "App-Version": version,
        "AppVersion": version,
        "appType": "1",
        "authorization": token,
        "Content-Type": "application/json",
        "Origin": "https://www.youpin898.com",
        "Referer": "https://www.youpin898.com/",
        "platform": "pc",
        "secret-v": "h5_v1",
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36"
        ),
    }
    device_id = str(os.environ.get("YOUPIN_DEVICE_ID") or "").strip()
    device_uk = str(os.environ.get("YOUPIN_DEVICE_UK") or "").strip()
    uk = str(os.environ.get("YOUPIN_UK") or "").strip()
    if device_id:
        headers["deviceId"] = device_id
    if device_uk:
        headers["deviceUk"] = device_uk
    if uk:
        headers["uk"] = uk
    return headers


def post_json(url: str, body: dict[str, Any], token: str, timeout: int = 25) -> dict[str, Any]:
    payload = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    request = Request(url, data=payload, headers=youpin_headers(token), method="POST")
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8")
    except HTTPError as exc:
        body_text = ""
        try:
            body_text = exc.read().decode("utf-8")
        except Exception:
            body_text = ""
        if exc.code in (401, 403):
            raise YoupinError("悠悠登录失效或被拒绝，请更新 YOUPIN_TOKEN。") from None
        snippet = body_text[:180].replace("\n", " ")
        raise YoupinError(f"悠悠接口 HTTP {exc.code}：{snippet or url}") from None
    except URLError as exc:
        raise YoupinError(f"悠悠接口网络失败：{exc.reason}") from None
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise YoupinError("悠悠接口返回不是 JSON。") from exc
    if not isinstance(data, dict):
        raise YoupinError("悠悠接口返回格式异常。")
    return data


def youpin_code(payload: dict[str, Any]):
    return payload.get("Code", payload.get("code"))


def youpin_message(payload: dict[str, Any]) -> str:
    return str(payload.get("Msg") or payload.get("msg") or payload.get("Message") or "").strip()


def ensure_youpin_ok(payload: dict[str, Any], stage: str) -> None:
    code = youpin_code(payload)
    message = youpin_message(payload)
    if code in (84103, 84101, 401, 403) or "登录" in message:
        raise YoupinError("悠悠需要登录，请在电脑端复制 Authorization 到 YOUPIN_TOKEN。")
    if code in (85100, "85100") or "版本过低" in message:
        raise YoupinError("悠悠把请求拦了，请同时配置 YOUPIN_UK、YOUPIN_DEVICE_UK、YOUPIN_DEVICE_ID。")
    if code not in (0, "0", 200, "200", None):
        raise YoupinError(f"{stage}未成功，业务码 {code}{('：' + message) if message else ''}。")


def iter_rows(payload: dict[str, Any]) -> list[dict[str, Any]]:
    data = payload.get("Data", payload.get("data"))
    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]
    if not isinstance(data, dict):
        return []
    for key in (
        "TemplateList",
        "CommodityList",
        "PurchaseList",
        "purchaseOrderResponseList",
        "Items",
        "list",
        "records",
        "rows",
        "pageList",
        "OrderList",
    ):
        items = data.get(key)
        if isinstance(items, list):
            return [item for item in items if isinstance(item, dict)]
    inner = data.get("Data") or data.get("data")
    if isinstance(inner, list):
        return [item for item in inner if isinstance(item, dict)]
    return []


def special_item(name: str) -> bool:
    text = str(name or "")
    lowered = text.lower()
    return any(
        token in lowered or token in text
        for token in ("stattrak", "stat trak", "souvenir", "暗金", "纪念")
    )


def template_names(item: dict[str, Any]) -> list[str]:
    names = []
    for key in (
        "CommodityHashName",
        "commodityHashName",
        "HashName",
        "hashName",
        "MarketHashName",
        "marketHashName",
        "CommodityName",
        "commodityName",
        "Name",
        "name",
    ):
        value = str(item.get(key) or "").strip()
        if value:
            names.append(value)
    return names


def parse_template_quote(item: dict[str, Any]) -> dict[str, Any]:
    names = template_names(item)
    return {
        "template_id": str(item.get("Id") or item.get("id") or item.get("TemplateId") or item.get("templateId") or "").strip(),
        "name": names[0] if names else "",
        "names": names,
        "hash_name": str(
            item.get("CommodityHashName")
            or item.get("commodityHashName")
            or item.get("HashName")
            or item.get("MarketHashName")
            or ""
        ).strip(),
        "price": as_number(item.get("Price") or item.get("price") or item.get("MinSellPrice") or item.get("SellPrice")),
        "on_sale": as_int(item.get("OnSaleCount") or item.get("onSaleCount") or item.get("SellNum") or item.get("OnSaleNum")),
        "purchase_price": as_number(
            item.get("PurchasePrice")
            or item.get("MaxPurchasePrice")
            or item.get("BuyPrice")
            or item.get("ReferencePrice")
        ),
        "on_purchase": as_int(
            item.get("OnPurchaseCount")
            or item.get("PurchaseCount")
            or item.get("BuyNum")
            or item.get("OnPurchaseNum")
        ),
        "raw": item,
    }


def pick_template(items: list[dict[str, Any]], target: dict[str, Any]) -> dict[str, Any] | None:
    wanted_id = str(target.get("template_id") or "").strip()
    wanted_hash = str(target.get("market_hash_name") or "").strip().lower()
    wanted_query = str(target.get("query") or wanted_hash).strip().lower()
    parsed = [parse_template_quote(item) for item in items]
    parsed = [item for item in parsed if item["template_id"] or item["names"]]
    if wanted_id:
        matched = [item for item in parsed if item["template_id"] == wanted_id]
        if len(matched) == 1:
            return matched[0]
    exact_hash = []
    exact_query = []
    for item in parsed:
        joined = [name.lower() for name in item["names"]]
        if any(special_item(name) for name in item["names"]):
            continue
        if wanted_hash and wanted_hash in joined:
            exact_hash.append(item)
        elif wanted_query and wanted_query in joined:
            exact_query.append(item)
    if len(exact_hash) == 1:
        return exact_hash[0]
    if len(exact_query) == 1:
        return exact_query[0]
    return None


def parse_purchase_book(payload: dict[str, Any]) -> dict[str, Any]:
    orders = []
    for item in iter_rows(payload):
        price = as_number(
            item.get("purchasePrice")
            or item.get("PurchasePrice")
            or item.get("Price")
            or item.get("price")
            or item.get("UnitPrice")
        )
        qty = as_int(
            item.get("surplusQuantity")
            or item.get("SurplusQuantity")
            or item.get("Num")
            or item.get("qty")
            or item.get("Quantity")
            or item.get("Count")
            or item.get("number")
        ) or 1
        if price is None or qty <= 0:
            continue
        orders.append(
            {
                "external_id": str(
                    item.get("purchaseNo") or item.get("Id") or item.get("id") or item.get("OrderNo") or ""
                ).strip()
                or None,
                "price": price,
                "qty": qty,
                "abrade": str(item.get("abradeText") or "").strip() or None,
            }
        )
    orders.sort(key=lambda row: (-row["price"], -row["qty"]))
    data = payload.get("Data") if isinstance(payload.get("Data"), dict) else payload.get("data")
    top = orders[0]["price"] if orders else as_number(data.get("MaxPrice") if isinstance(data, dict) else None)
    listed = sum(row["qty"] for row in orders) if orders else None
    total = as_int(data.get("total") if isinstance(data, dict) else None)
    if total is None:
        total = listed
    return {"orders": orders[:8], "top_price": top, "total_qty": total}


def book_from_quote(quote: dict[str, Any], purchase: dict[str, Any] | None = None) -> dict[str, Any]:
    purchase = purchase or {}
    bid_orders = purchase.get("orders") or []
    bid_price = purchase.get("top_price")
    if bid_price is None:
        bid_price = quote.get("purchase_price")
    bid_qty = purchase.get("total_qty")
    if bid_qty is None:
        bid_qty = quote.get("on_purchase")
    ask_price = quote.get("price")
    ask_qty = quote.get("on_sale")
    ask_orders = []
    if ask_price is not None and ask_qty:
        ask_orders = [{"price": ask_price, "qty": ask_qty}]
    return {
        "bid_price_top": bid_price,
        "bid_qty_total": bid_qty,
        "bid_orders": bid_orders,
        "ask_orders": ask_orders,
        "flash": {"min_price": ask_price, "selling_qty": ask_qty} if ask_price is not None or ask_qty is not None else {},
    }


def youpin_display_price(book: dict[str, Any]) -> tuple[float | None, str | None, dict[str, Any]]:
    """求购价高于在售底时，多半是低磨损专收，不当作成流通档出货价。"""
    chosen = choose_display_price(book)
    ask = chosen.get("flash_min_price")
    bid = chosen.get("bid_price")
    if bid is not None and (ask is None or bid <= ask):
        return bid, "bid", chosen
    if ask is not None:
        return ask, "flash_min", chosen
    return chosen.get("display_price"), chosen.get("price_kind"), chosen


def load_enabled_objects(db_path: str, category: str) -> set[str]:
    conn = sqlite3.connect(db_path)
    try:
        rows = conn.execute(
            """
            SELECT o.name
            FROM categories c
            JOIN objects o ON o.category_id = c.id
            WHERE c.name = ?
              AND COALESCE(c.is_archived, 0) = 0
              AND COALESCE(o.is_archived, 0) = 0
            ORDER BY o.name
            """,
            (category,),
        ).fetchall()
    finally:
        conn.close()
    return {row[0] for row in rows}


def load_source_targets(db_path: str) -> list[dict[str, Any]]:
    mappings, configured = load_enabled_source_mappings(db_path, SOURCE_KEY)
    if not configured:
        return [
            {
                **target,
                "query": target["market_hash_name"],
                "external_key": target["market_hash_name"],
                "template_id": "",
            }
            for target in SOURCE_TARGETS
        ]

    targets = []
    for mapping in mappings:
        meta = mapping.get("external_meta") or {}
        object_name = str(mapping.get("object_name") or "").strip()
        variant_name = str(mapping.get("variant_name") or "").strip()
        hash_name = str(meta.get("market_hash_name") or mapping.get("external_key") or "").strip()
        if not object_name or not hash_name:
            continue
        targets.append(
            {
                "object": object_name,
                "variant": variant_name,
                "kind": str(meta.get("kind") or "skin"),
                "market_hash_name": hash_name,
                "query": str(meta.get("query") or hash_name).strip(),
                "template_id": str(meta.get("template_id") or "").strip(),
                "external_key": str(mapping.get("external_key") or hash_name).strip(),
            }
        )
    return targets


def merge_mapping_meta(db_path: str, external_key: str, extra: dict[str, Any]) -> None:
    conn = sqlite3.connect(db_path)
    try:
        row = conn.execute(
            "SELECT external_meta_json FROM source_mappings WHERE source_key = ? AND external_key = ?",
            (SOURCE_KEY, external_key),
        ).fetchone()
        current = {}
        if row and row[0]:
            try:
                parsed = json.loads(row[0])
                if isinstance(parsed, dict):
                    current = parsed
            except (TypeError, json.JSONDecodeError):
                current = {}
        current.update({key: value for key, value in extra.items() if value not in (None, "")})
        conn.execute(
            """
            UPDATE source_mappings
            SET external_meta_json = ?, updated_at = CURRENT_TIMESTAMP
            WHERE source_key = ? AND external_key = ?
            """,
            (json.dumps(current, ensure_ascii=False), SOURCE_KEY, external_key),
        )
        conn.commit()
    finally:
        conn.close()


def has_price_kind_column(conn) -> bool:
    rows = conn.execute("PRAGMA table_info(price_records)").fetchall()
    return any(str(row[1]) == "price_kind" for row in rows)


def upsert_price_records(db_path: str, records: list[dict[str, Any]], dry_run: bool = False):
    inserted = 0
    updated = 0
    skipped = 0
    results = []
    if dry_run:
        for record in records:
            results.append({**record, "action": "dry_run"})
        return inserted, updated, skipped, results

    conn = sqlite3.connect(db_path)
    try:
        kind_column = has_price_kind_column(conn)
        for record in records:
            now = datetime.now().isoformat()
            existing = conn.execute(
                """
                SELECT id, price, COALESCE(source, '')
                FROM price_records
                WHERE date = ?
                  AND category = ?
                  AND object_name = ?
                  AND COALESCE(variant, '') = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (record["price_date"], record["category"], record["object"], record["variant"]),
            ).fetchone()
            price_kind = record.get("price_kind") or "avg_deal"
            if existing is None:
                if kind_column:
                    conn.execute(
                        """
                        INSERT INTO price_records
                          (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            record["price_date"],
                            record["category"],
                            record["object"],
                            record["variant"],
                            record["price"],
                            record["source"],
                            "",
                            price_kind,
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
                            record["price_date"],
                            record["category"],
                            record["object"],
                            record["variant"],
                            record["price"],
                            record["source"],
                            "",
                            now,
                            now,
                        ),
                    )
                inserted += 1
                results.append({**record, "action": "insert"})
                continue
            record_id, old_price, old_source = existing
            if float(old_price) == float(record["price"]) and str(old_source or "") == str(record["source"] or ""):
                skipped += 1
                results.append({**record, "action": "skip", "id": record_id})
                continue
            if kind_column:
                conn.execute(
                    """
                    UPDATE price_records
                    SET price = ?, source = ?, price_kind = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (record["price"], record["source"], price_kind, now, record_id),
                )
            else:
                conn.execute(
                    """
                    UPDATE price_records
                    SET price = ?, source = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (record["price"], record["source"], now, record_id),
                )
            updated += 1
            results.append({**record, "action": "update", "id": record_id, "old_price": old_price})
        conn.commit()
    finally:
        conn.close()
    return inserted, updated, skipped, results


def load_fixture(path: str) -> dict[str, Any]:
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise YoupinError("fixture 不是 JSON 对象。")
    return payload


class YoupinClient:
    def __init__(self, token: str = "", fixture: dict[str, Any] | None = None, interval_sec: float = DEFAULT_INTERVAL_SEC):
        self.token = token
        self.fixture = fixture or {}
        self.interval_sec = max(0.0, float(interval_sec))
        self._last_call = 0.0

    def _pace(self) -> None:
        if self.fixture or self.interval_sec <= 0:
            return
        elapsed = time.monotonic() - self._last_call
        if self._last_call and elapsed < self.interval_sec:
            time.sleep(self.interval_sec - elapsed)
        self._last_call = time.monotonic()

    def search_templates(self, target: dict[str, Any]) -> dict[str, Any]:
        if self.fixture:
            payload = self.fixture.get("templates") or self.fixture
            if not isinstance(payload, dict):
                raise YoupinError("fixture.templates 格式异常。")
            return payload
        self._pace()
        if not str(os.environ.get("YOUPIN_UK") or "").strip():
            raise YoupinError("缺少 YOUPIN_UK。请从网页请求头复制 uk、deviceUk、deviceId。")
        body = {
            "listSortType": 0,
            "sortType": 0,
            "pageSize": 20,
            "pageIndex": 1,
            "keyWords": target.get("query") or target["market_hash_name"],
        }
        payload = post_json(TEMPLATE_SEARCH_URL, body, self.token)
        ensure_youpin_ok(payload, "悠悠在售模板搜索")
        return payload

    def purchase_book(self, template_id: str) -> dict[str, Any] | None:
        if not template_id:
            return None
        purchases = self.fixture.get("purchases") if self.fixture else None
        if isinstance(purchases, dict) and template_id in purchases:
            payload = purchases[template_id]
            if isinstance(payload, dict):
                return parse_purchase_book(payload)
            return None
        if self.fixture:
            return None
        template_value: Any = int(template_id) if str(template_id).isdigit() else template_id
        body = {"templateId": template_value, "pageIndex": 1, "pageSize": 20}
        self._pace()
        payload = post_json(PURCHASE_URL, body, self.token)
        ensure_youpin_ok(payload, "悠悠求购")
        return parse_purchase_book(payload)


def collect_records(client: YoupinClient, targets: list[dict[str, Any]], category: str, source_name: str, price_date: str, persist_meta: bool, db_path: str):
    records = []
    seen = []
    matched = []
    missing = {}
    source_errors = []
    for target in targets:
        external_key = target["external_key"]
        try:
            payload = client.search_templates(target)
            quote = pick_template(iter_rows(payload), target)
            if quote is None:
                missing[external_key] = "悠悠搜索未唯一匹配到该流通款"
                continue
            seen.append(external_key)
            if persist_meta and quote.get("template_id") and quote["template_id"] != target.get("template_id"):
                merge_mapping_meta(db_path, external_key, {"template_id": quote["template_id"]})
            purchase = None
            if quote.get("purchase_price") is None or quote.get("on_purchase") is None:
                purchase = client.purchase_book(quote.get("template_id") or "")
            book = book_from_quote(quote, purchase)
            display, price_kind, _chosen = youpin_display_price(book)
            if display is None:
                missing[external_key] = "悠悠未返回在售或求购价"
                continue
            records.append(
                {
                    "category": category,
                    "object": target["object"],
                    "variant": target.get("variant") or "",
                    "price": display,
                    "price_kind": price_kind or "avg_deal",
                    "price_date": price_date,
                    "source": source_name,
                    "mapping_external_key": external_key,
                    "template_id": quote.get("template_id"),
                    "book": book,
                }
            )
            matched.append(external_key)
        except YoupinError as exc:
            message = str(exc)
            if "登录" in message:
                raise
            missing[external_key] = message
            source_errors.append({"external_key": external_key, "message": message})
    return records, seen, matched, missing, source_errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch Youpin CS2 circulating SKU quotes into commodity price records")
    parser.add_argument("--db", default=DEFAULT_DB_PATH, help="SQLite database path")
    parser.add_argument("--category", default=CATEGORY_NAME)
    parser.add_argument("--source-name", default=SOURCE_NAME)
    parser.add_argument("--date", default="", help="Override Shanghai date YYYY-MM-DD")
    parser.add_argument("--fixture", default="", help="Offline JSON payload, skip live Youpin")
    parser.add_argument("--interval", type=float, default=DEFAULT_INTERVAL_SEC, help="Seconds between live Youpin calls")
    parser.add_argument("--limit", type=int, default=0, help="Only first N enabled mappings")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    db_path = Path(args.db)
    if not db_path.exists():
        return emit({"success": False, "message": f"数据库不存在：{db_path}"}, 1)

    fixture = load_fixture(args.fixture) if args.fixture else None
    token = read_token()
    if fixture is None and not token:
        return emit(
            {
                "success": False,
                "message": "未配置 YOUPIN_TOKEN。在悠悠有品网页登录后，把请求头 Authorization 整段贴到环境变量再跑。",
            },
            1,
        )

    enabled_objects = load_enabled_objects(str(db_path), args.category)
    if not enabled_objects:
        return emit(
            {
                "success": True,
                "status": "skipped",
                "skipped": True,
                "message": f"系统里没有启用的{args.category}，本次悠悠 CS2 价格更新已跳过",
                "inserted_count": 0,
                "updated_count": 0,
                "skipped_count": 0,
                "source_count": 0,
                "matched_count": 0,
                "records": [],
            }
        )

    targets = [target for target in load_source_targets(str(db_path)) if target["object"] in enabled_objects]
    if args.limit and args.limit > 0:
        targets = targets[: args.limit]
    if not targets:
        return emit(
            {
                "success": True,
                "status": "skipped",
                "skipped": True,
                "message": "悠悠 CS2 价格更新已跳过：当前没有启用的数据源映射",
                "inserted_count": 0,
                "updated_count": 0,
                "skipped_count": 0,
                "source_count": 0,
                "matched_count": 0,
                "unmapped_enabled_objects": sorted(enabled_objects),
                "records": [],
            }
        )

    price_date = args.date.strip() or shanghai_today()
    client = YoupinClient(token=token, fixture=fixture, interval_sec=0 if fixture else args.interval)
    try:
        records, seen, matched, missing, source_errors = collect_records(
            client,
            targets,
            args.category,
            args.source_name,
            price_date,
            persist_meta=not args.dry_run and fixture is None,
            db_path=str(db_path),
        )
    except Exception as exc:
        if not args.dry_run:
            mark_source_run_error(str(db_path), SOURCE_KEY, f"悠悠 CS2 价格更新失败：{exc}")
        return emit({"success": False, "message": str(exc)}, 1)

    if not args.dry_run:
        mark_source_mappings_seen(str(db_path), SOURCE_KEY, seen)

    if not records:
        if not args.dry_run:
            mark_source_mapping_errors(str(db_path), SOURCE_KEY, missing)
        return emit(
            {
                "success": False,
                "message": "悠悠未返回可匹配流通款的价格",
                "inserted_count": 0,
                "updated_count": 0,
                "skipped_count": 0,
                "source_count": len(targets),
                "matched_count": 0,
                "source_errors": source_errors,
                "missing_source_objects": sorted({target["object"] for target in targets}),
            },
            1,
        )

    inserted, updated, skipped, results = upsert_price_records(str(db_path), records, args.dry_run)
    book_count = 0
    if not args.dry_run:
        for record in records:
            upsert_market_book(str(db_path), record, record.get("book") or {}, source_key=SOURCE_KEY)
            book_count += 1
        mark_source_mappings_matched(str(db_path), SOURCE_KEY, matched)
        mark_source_mapping_errors(
            str(db_path),
            SOURCE_KEY,
            {key: message for key, message in missing.items() if key not in matched},
        )

    target_objects = {target["object"] for target in targets}
    unmapped_enabled_objects = sorted(enabled_objects - target_objects)
    return emit(
        {
            "success": True,
            "status": "success",
            "message": (
                f"悠悠 CS2 价格更新完成：新增 {inserted}，更新 {updated}，跳过 {skipped}，"
                f"盘口 {book_count}，匹配 {len(matched)}/{len(targets)}"
            ),
            "inserted_count": inserted,
            "updated_count": updated,
            "skipped_count": skipped,
            "source_count": len(targets),
            "matched_count": len(matched),
            "book_count": book_count,
            "source": args.source_name,
            "price_date": price_date,
            "unmapped_enabled_objects": unmapped_enabled_objects,
            "source_errors": source_errors,
            "records": [
                {
                    "object": item["object"],
                    "variant": item["variant"],
                    "price": item["price"],
                    "price_kind": item["price_kind"],
                    "price_date": item["price_date"],
                    "action": item.get("action"),
                    "template_id": item.get("template_id"),
                }
                for item in results
            ],
        }
    )


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        emit({"success": False, "message": str(exc)}, 1)
        raise
