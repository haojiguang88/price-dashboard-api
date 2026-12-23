#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""悠悠有品 CS2 流通款日更：在售底价、求购顶、在售/求购件数。

只读采集。2026-12-20 起改走 App 匿名接口（api.youpin898.com）：行情读接口无需登录、
无 token 过期问题；signature 头服务端不校验；限流按路径计分，触发 85100 自动退避重试。
SKU 按 template + 磨损档，不接贴纸唯一件。最后一行 stdout 输出任务中心 JSON。
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import sqlite3
import ssl
import sys
import time
import uuid
from datetime import datetime
from http.client import HTTPException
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
APP_BASE = "https://api.youpin898.com"
APP_SEARCH_URL = APP_BASE + "/api/homepage/search/new/list"
APP_DETAIL_URL = APP_BASE + "/api/homepage/v2/detail/template/info/simple"
APP_PURCHASE_URL = APP_BASE + "/api/youpin/bff/trade/purchase/order/getTemplatePurchaseOrderPageList"
# App 端设备头三件套（来自 P6 实机抓包；requestTag 每次随机合成即可通过网关）
APP_DEVICE_ID = "aydJlduNuQ4DAGUE6yO24pMv"
APP_UK = "5I6GVGQh7WehCuztY6104tKOg0ioWhcH4y0DGISzlZZb2FoHPsEHJGyd78VuWYH1I"
APP_DEVICE_UK = "5I6GJmfeiwmBa8o14ae2jWZSDgl9Qc8jmGgY4nkmGaabhnUktjKMIgHIJvFNvtl1O"
RATE_LIMIT_CODE = 85100
RATE_LIMIT_BACKOFF_SEC = 75
RATE_LIMIT_RETRIES = 2
RATE_LIMIT_ABORT_AFTER = 3
RATE_LIMIT_ABORT_MESSAGE = (
    "悠悠接口连续 3 个 SKU 返回 85100 且尚未命中任何流通款，已快速熔断。"
    "可能是设备头/版本号配置异常，或出口被限流。"
)
RATE_LIMIT_UNATTEMPTED_MESSAGE = "悠悠接口连续 3 个 SKU 返回 85100，本轮提前停止，该流通款未采。"
DEFAULT_APP_VERSION = "5.52.3"
MIN_APP_VERSION = (5, 50, 0)
LOGIN_CODES = {84103, 84101, 401, 403, 2002, "84103", "84101", "401", "403", "2002"}
DEFAULT_DB_PATH = (
    os.environ.get("BUSINESS_DB_PATH")
    or str(Path(__file__).resolve().parents[2] / "data" / "price_dashboard_business.db")
)

SOURCE_TARGETS = [
    {"object": "梦魇武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Dreams & Nightmares Case", "template_id": "101422"},
    {"object": "Fever 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Fever Case", "template_id": "110657"},
    {"object": "Gallery 武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Gallery Case", "template_id": "109499"},
    {"object": "命悬一线武器箱", "variant": "原箱", "kind": "case", "market_hash_name": "Clutch Case", "template_id": "12"},
    {"object": "AK-47 石板", "variant": "略有磨损", "kind": "skin", "market_hash_name": "AK-47 | Slate (Minimal Wear)", "template_id": "53383"},
    {"object": "AK-47 红线", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Redline (Field-Tested)", "template_id": "1414"},
    {"object": "AK-47 传承", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Inheritance (Field-Tested)", "template_id": "108533"},
    {"object": "USP-S Printstream", "variant": "久经沙场", "kind": "skin", "market_hash_name": "USP-S | Printstream (Field-Tested)", "template_id": "102294"},
    {"object": "沙漠之鹰 Printstream", "variant": "久经沙场", "kind": "skin", "market_hash_name": "Desert Eagle | Printstream (Field-Tested)", "template_id": "1644"},
    {"object": "AK-47 二西莫夫", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Asiimov (Field-Tested)", "template_id": "1567"},
    {"object": "AWP 黑色魅影", "variant": "略有磨损", "kind": "skin", "market_hash_name": "AWP | Neo-Noir (Minimal Wear)", "template_id": "527"},
    {"object": "M4A4 黑色魅影", "variant": "略有磨损", "kind": "skin", "market_hash_name": "M4A4 | Neo-Noir (Minimal Wear)", "template_id": "2376"},
    {"object": "AWP 二西莫夫", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AWP | Asiimov (Field-Tested)", "template_id": "407"},
    {"object": "M4A1-S Printstream", "variant": "久经沙场", "kind": "skin", "market_hash_name": "M4A1-S | Printstream (Field-Tested)", "template_id": "34833"},
    {"object": "AK-47 血腥运动", "variant": "略有磨损", "kind": "skin", "market_hash_name": "AK-47 | Bloodsport (Minimal Wear)", "template_id": "1572"},
    {"object": "AK-47 火神", "variant": "久经沙场", "kind": "skin", "market_hash_name": "AK-47 | Vulcan (Field-Tested)", "template_id": "862"},
    {"object": "M4A4 二西莫夫", "variant": "久经沙场", "kind": "skin", "market_hash_name": "M4A4 | Asiimov (Field-Tested)", "template_id": "2614"},
    {"object": "猎杀者匕首", "variant": "原版", "kind": "knife", "market_hash_name": "★ Huntsman Knife", "template_id": "49690"},
    {"object": "短剑", "variant": "原版", "kind": "knife", "market_hash_name": "★ Stiletto Knife", "template_id": "2791"},
    {"object": "刺刀", "variant": "原版", "kind": "knife", "market_hash_name": "★ Bayonet", "template_id": "44488", "query": "刺刀"},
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


def jwt_exp_unix(token: str) -> int | None:
    raw = str(token or "").strip()
    if raw.lower().startswith("bearer "):
        raw = raw.split(" ", 1)[1].strip()
    parts = raw.split(".")
    if len(parts) < 2:
        return None
    payload = parts[1] + ("=" * (-len(parts[1]) % 4))
    try:
        data = json.loads(base64.urlsafe_b64decode(payload.encode("ascii")))
    except Exception:
        return None
    try:
        return int(data.get("exp"))
    except (TypeError, ValueError):
        return None


def collection_auth_failed(matched: list[str], targets: list[dict[str, Any]], source_errors: list[dict[str, Any]]) -> str | None:
    if len(targets) >= 3 and len(matched) * 2 < len(targets):
        return (
            f"悠悠匹配过低（{len(matched)}/{len(targets)}），"
            "请检查网络出口或稍后重跑（App 匿名接口偶发按路径限流）。"
        )
    return None


def parse_app_version(raw: str) -> tuple[int, int, int] | None:
    parts = str(raw or "").strip().split(".")
    if not parts or any(not part.isdigit() for part in parts[:3]):
        return None
    numbers = [int(part) for part in parts[:3]]
    while len(numbers) < 3:
        numbers.append(0)
    return numbers[0], numbers[1], numbers[2]


def resolve_app_version() -> str:
    raw = str(os.environ.get("YOUPIN_APP_VERSION") or "").strip()
    parsed = parse_app_version(raw) if raw else None
    if parsed is None or parsed < MIN_APP_VERSION:
        return DEFAULT_APP_VERSION
    return raw


def resolve_app_device_header(env_name: str, fallback: str) -> str:
    value = str(os.environ.get(env_name) or "").strip()
    return value or fallback


def youpin_headers(token: str = "") -> dict[str, str]:
    version = resolve_app_version()
    device_id = resolve_app_device_header("YOUPIN_APP_DEVICE_ID", APP_DEVICE_ID)
    uk = resolve_app_device_header("YOUPIN_APP_UK", APP_UK)
    device_uk = resolve_app_device_header("YOUPIN_APP_DEVICE_UK", APP_DEVICE_UK)
    tag = uuid.uuid4().hex.upper()
    return {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": f"Android/15 official com.uu898.uuhavequality/{version} okhttp/4.9.3",
        "Gameid": GAME_ID,
        "platform": "android",
        "App-Version": version,
        "AppType": "4",
        "package-type": "uuyp",
        "deviceType": "0",
        "deviceChannel": "tencent",
        "currentTheme": "Dark",
        "Content-Encoding": "gzip",
        "deviceBrand": "",
        "DeviceToken": device_id,
        "DeviceId": device_id,
        "requestTag": tag,
        "uk": uk,
        "deviceUk": device_uk,
        "Device-Info": json.dumps(
            {
                "deviceType": "Pixel6",
                "systemName ": "Android",
                "hasSteamApp": 0,
                "deviceId": device_id,
                "requestTag": tag,
                "systemVersion": "15",
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
    }


def _ssl_context() -> ssl.SSLContext:
    """系统 python3 的 urllib 常拿不到 CA；certifi 优先，退回系统 pem。"""
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        for pem in ("/etc/ssl/cert.pem", "/private/etc/ssl/cert.pem"):
            if os.path.exists(pem):
                return ssl.create_default_context(cafile=pem)
    return ssl.create_default_context()


def post_json_once(url: str, body: dict[str, Any], timeout: int = 25) -> dict[str, Any]:
    payload = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    request = Request(url, data=payload, headers=youpin_headers(), method="POST")
    try:
        with urlopen(request, timeout=timeout, context=_ssl_context()) as response:
            raw = response.read().decode("utf-8")
    except HTTPError as exc:
        body_text = ""
        try:
            body_text = exc.read().decode("utf-8")
        except Exception:
            body_text = ""
        if exc.code == 429:
            return {"code": RATE_LIMIT_CODE, "msg": "系统繁忙,请稍后再试"}
        snippet = body_text[:180].replace("\n", " ")
        raise YoupinError(f"悠悠接口 HTTP {exc.code}：{snippet or url}") from None
    except URLError as exc:
        raise YoupinError(f"悠悠接口网络失败：{exc.reason}") from None
    except (OSError, HTTPException) as exc:
        # 读响应阶段的超时/断连不会被包成 URLError；不转换会中断整轮采集。
        raise YoupinError(f"悠悠接口网络失败：{exc or type(exc).__name__}") from None
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise YoupinError("悠悠接口返回不是 JSON。") from exc
    if not isinstance(data, dict):
        raise YoupinError("悠悠接口返回格式异常。")
    return data


def post_json(
    url: str,
    body: dict[str, Any],
    token: str = "",
    timeout: int = 25,
    max_retries: int = RATE_LIMIT_RETRIES,
) -> dict[str, Any]:
    """带 85100 退避重试的 App 接口调用（限流按路径计分，冷却约 1 分钟自愈）。"""
    data = post_json_once(url, body, timeout=timeout)
    retries = 0
    while youpin_code(data) == RATE_LIMIT_CODE and retries < max_retries:
        retries += 1
        time.sleep(RATE_LIMIT_BACKOFF_SEC)
        data = post_json_once(url, body, timeout=timeout)
    return data


def youpin_code(payload: dict[str, Any]):
    return payload.get("Code", payload.get("code"))


def youpin_message(payload: dict[str, Any]) -> str:
    return str(payload.get("Msg") or payload.get("msg") or payload.get("Message") or "").strip()


def is_youpin_login_code(code) -> bool:
    return code in LOGIN_CODES


def is_youpin_login_error(exc: Exception) -> bool:
    message = str(exc)
    return "登录" in message or "YOUPIN_TOKEN" in message


def ensure_youpin_ok(payload: dict[str, Any], stage: str) -> None:
    code = youpin_code(payload)
    message = youpin_message(payload)
    if is_youpin_login_code(code) or "登录" in message:
        raise YoupinError("悠悠接口返回登录态异常（App 匿名接口正常不需要登录）。")
    if code in (RATE_LIMIT_CODE, str(RATE_LIMIT_CODE)) or "版本过低" in message:
        raise YoupinError("悠悠接口限流（85100），退避重试后仍失败，请加大 --interval 或稍后重跑。")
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
        "responseList",
        "commodityTemplateList",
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


TEMPLATE_HASH_KEYS = (
    "CommodityHashName",
    "commodityHashName",
    "HashName",
    "hashName",
    "MarketHashName",
    "marketHashName",
)
TEMPLATE_NAME_KEYS = TEMPLATE_HASH_KEYS + (
    "CommodityName",
    "commodityName",
    "Name",
    "name",
)


def template_names(item: dict[str, Any]) -> list[str]:
    names = []
    seen = set()
    for key in TEMPLATE_NAME_KEYS:
        value = str(item.get(key) or "").strip()
        if value and value not in seen:
            seen.add(value)
            names.append(value)
    return names


def template_info_hash_name(item: dict[str, Any]) -> str:
    for key in TEMPLATE_HASH_KEYS:
        value = str(item.get(key) or "").strip()
        if value:
            return value
    return ""


def payload_data_dict(payload: dict[str, Any]) -> dict[str, Any]:
    data = payload.get("Data", payload.get("data"))
    return data if isinstance(data, dict) else {}


def extract_template_info(detail: dict[str, Any]) -> dict[str, Any] | None:
    data = payload_data_dict(detail)
    info = data.get("TemplateInfo") or data.get("templateInfo")
    if isinstance(info, dict):
        return info
    rows = iter_rows(detail)
    if len(rows) == 1:
        return rows[0]
    return None


def template_info_matches_target(info: dict[str, Any], target: dict[str, Any]) -> bool:
    names = template_names(info)
    if any(special_item(name) for name in names):
        return False
    wanted = str(target.get("market_hash_name") or "").strip()
    actual_hash = template_info_hash_name(info)
    if wanted and actual_hash and wanted.lower() != actual_hash.lower():
        return False
    return True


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
        "price": as_number(item.get("Price") or item.get("price") or item.get("MinPrice") or item.get("MinSellPrice") or item.get("SellPrice")),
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


def _order_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def is_unrestricted_purchase_order(item: dict[str, Any]) -> bool:
    for key in ("abradeText", "specialStyle", "fadeText", "paintSeed", "paintSeedText"):
        text = _order_text(item.get(key))
        if text and text != "不限":
            return False
    labels = item.get("purchaseLabelList")
    if isinstance(labels, list) and labels:
        return False
    type_id = item.get("typeId")
    if type_id is not None and str(type_id).strip() not in ("", "-1", "0"):
        return False
    return True


def _purchase_order_from_item(item: dict[str, Any]) -> dict[str, Any] | None:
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
        return None
    return {
        "external_id": str(
            item.get("purchaseNo") or item.get("Id") or item.get("id") or item.get("OrderNo") or ""
        ).strip()
        or None,
        "price": price,
        "qty": qty,
        "abrade": _order_text(item.get("abradeText")) or None,
    }


def parse_purchase_book(payload: dict[str, Any], ask_price=None) -> dict[str, Any]:
    raw_valid = 0
    orders = []
    for item in iter_rows(payload):
        parsed = _purchase_order_from_item(item)
        if parsed is None:
            continue
        raw_valid += 1
        if not is_unrestricted_purchase_order(item):
            continue
        if ask_price is not None and parsed["price"] > ask_price:
            continue
        orders.append(parsed)
    orders.sort(key=lambda row: (-row["price"], -row["qty"]))
    filtered = raw_valid > len(orders)
    listed = sum(row["qty"] for row in orders) if orders else None
    data = payload_data_dict(payload)
    api_total = as_int(data.get("total"))
    if filtered:
        top = orders[0]["price"] if orders else None
        total = listed
    else:
        top = orders[0]["price"] if orders else None
        total = api_total if api_total is not None else listed
    return {
        "orders": orders,
        "top_price": top,
        "total_qty": total,
        "api_total": api_total,
        "raw_valid_count": raw_valid,
        "filtered": filtered,
    }


def book_from_quote(quote: dict[str, Any], purchase: dict[str, Any] | None = None) -> dict[str, Any]:
    fetched_purchase = purchase is not None
    purchase = purchase or {}
    bid_orders = list(purchase.get("orders") or [])
    bid_price = purchase.get("top_price")
    bid_qty = purchase.get("total_qty")
    if not fetched_purchase:
        if bid_price is None:
            bid_price = quote.get("purchase_price")
        if bid_qty is None:
            bid_qty = quote.get("on_purchase")
    ask_price = quote.get("price")
    ask_qty = quote.get("on_sale")
    cleared_inverted = False
    if bid_price is not None and ask_price is not None and bid_price > ask_price:
        bid_price = None
        bid_qty = None
        bid_orders = [order for order in bid_orders if order.get("price") is not None and order["price"] <= ask_price]
        cleared_inverted = True
    ask_orders = []
    if ask_price is not None and ask_qty:
        ask_orders = [{"price": ask_price, "qty": ask_qty}]
    return {
        "bid_price_top": bid_price,
        "bid_qty_total": bid_qty,
        "bid_orders": bid_orders,
        "ask_orders": ask_orders,
        "flash": {"min_price": ask_price, "selling_qty": ask_qty} if ask_price is not None or ask_qty is not None else {},
        "replace_bid": fetched_purchase or cleared_inverted,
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
                "query": str(target.get("query") or target["market_hash_name"]),
                "external_key": target["market_hash_name"],
                "template_id": str(target.get("template_id") or ""),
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
        query = target.get("query") or target["market_hash_name"]
        body = {
            "filterMap": {},
            "gameId": int(GAME_ID),
            "keyWords": query,
            "listSortType": 0,
            "listType": 10,
            "pageCode": "MARKET_PAGE_BUY_COMMODITY_PAGE",
            "pageIndex": 1,
            "pageSize": 20,
        }
        payload = post_json(APP_SEARCH_URL, body, self.token)
        ensure_youpin_ok(payload, "悠悠市场搜索")
        return payload

    def _fixture_lookup(self, group: str, template_id: str) -> dict[str, Any] | None:
        if not self.fixture:
            return None
        entries = self.fixture.get(group)
        if not isinstance(entries, dict):
            return None
        payload = entries.get(template_id)
        if payload is None:
            payload = entries.get(str(template_id))
        return payload if isinstance(payload, dict) else None

    def quote_by_template_id(self, target: dict[str, Any]) -> dict[str, Any] | None:
        template_id = str(target.get("template_id") or "").strip()
        if not template_id:
            return None
        if self.fixture:
            detail = self._fixture_lookup("template_details", template_id) or self._fixture_lookup(
                "templateDetails", template_id
            )
            if not isinstance(detail, dict):
                templates = self.fixture.get("templates")
                if isinstance(templates, dict):
                    return pick_template(iter_rows(templates), target)
                return None
        else:
            self._pace()
            version = resolve_app_version()
            body = {
                "appVersion": version,
                "gameId": int(GAME_ID),
                "pageSourceCode": "PG3000003",
                "preSalePageSourceCode": "PG2000001",
                "supportFilterShowName": 3,
                "templateId": int(template_id) if template_id.isdigit() else template_id,
            }
            detail = post_json(APP_DETAIL_URL, body, self.token)
            ensure_youpin_ok(detail, "悠悠模板详情")
        template_info = extract_template_info(detail)
        if template_info is None or not template_names(template_info):
            return None
        if not template_info_matches_target(template_info, target):
            return None
        names = template_names(template_info)
        hash_name = template_info_hash_name(template_info) or str(target.get("market_hash_name") or "")
        return {
            "template_id": str(template_info.get("Id") or template_id).strip() or template_id,
            "name": names[0] if names else str(target.get("market_hash_name") or ""),
            "names": names or [str(target.get("market_hash_name") or "")],
            "hash_name": hash_name,
            "price": as_number(template_info.get("MinPrice")),
            "on_sale": as_int(template_info.get("OnSaleCount")),
            "purchase_price": None,
            "on_purchase": as_int(template_info.get("PurchaseCount")),
            "raw": template_info,
        }

    def resolve_quote(self, target: dict[str, Any]) -> dict[str, Any] | None:
        template_id = str(target.get("template_id") or "").strip()
        if template_id:
            # App 详情接口一个调用即含 MinPrice/OnSaleCount/PurchaseCount，优先走它
            return self.quote_by_template_id(target)
        try:
            payload = self.search_templates(target)
            return pick_template(iter_rows(payload), target)
        except YoupinError:
            if self.fixture:
                raise
            return None

    def _fixture_purchase_payload(self, template_id: str, page_index: int) -> dict[str, Any] | None:
        purchases = self.fixture.get("purchases") if self.fixture else None
        if not isinstance(purchases, dict):
            return None
        entry = purchases.get(template_id) or purchases.get(str(template_id))
        if entry is None:
            return None
        if isinstance(entry, list):
            if page_index - 1 >= len(entry):
                return {"Code": 0, "Data": {"purchaseOrderResponseList": []}}
            payload = entry[page_index - 1]
            return payload if isinstance(payload, dict) else None
        if isinstance(entry, dict) and isinstance(entry.get("pages"), list):
            pages = entry.get("pages") or []
            if page_index - 1 >= len(pages):
                return {"Code": 0, "Data": {"purchaseOrderResponseList": []}}
            payload = pages[page_index - 1]
            return payload if isinstance(payload, dict) else None
        if page_index == 1 and isinstance(entry, dict):
            return entry
        if page_index > 1:
            return {"Code": 0, "Data": {"purchaseOrderResponseList": []}}
        return None

    def _fetch_purchase_page(
        self, template_id: str, page_index: int, max_retries: int = RATE_LIMIT_RETRIES
    ) -> dict[str, Any] | None:
        if self.fixture:
            return self._fixture_purchase_payload(template_id, page_index)
        template_value: Any = int(template_id) if str(template_id).isdigit() else template_id
        body = {"templateId": template_value, "pageIndex": page_index, "pageSize": 20, "showMaxPriceFlag": False}
        self._pace()
        return post_json(APP_PURCHASE_URL, body, self.token, max_retries=max_retries)

    def purchase_book(self, template_id: str, ask_price=None) -> dict[str, Any] | None:
        if not template_id:
            return None
        if self.fixture and isinstance(self.fixture.get("purchases"), dict):
            purchases = self.fixture.get("purchases") or {}
            if template_id not in purchases and str(template_id) not in purchases:
                return None
        merged: list[dict[str, Any]] = []
        seen_ids: set[str] = set()
        last_first_no = None
        filtered_any = False
        raw_any = False
        used_extra_page = False
        page1_api_total = None
        for page_index in range(1, 5):
            # 已有普通求购时，后续页只是补深度：失败就收下已有页，也不为它退避等待。
            # 还没有普通求购时必须报错，否则会把“没翻到”误当成“没有求购”，改用在售价。
            has_bid = bool(merged)
            try:
                payload = self._fetch_purchase_page(
                    template_id, page_index, max_retries=0 if has_bid else RATE_LIMIT_RETRIES
                )
                if payload is None:
                    break
                ensure_youpin_ok(payload, "悠悠求购")
            except YoupinError as exc:
                if page_index > 1 and (has_bid or is_youpin_login_error(exc)):
                    break
                raise
            rows = iter_rows(payload)
            if not rows:
                break
            first_no = str(rows[0].get("purchaseNo") or rows[0].get("Id") or rows[0].get("id") or "").strip()
            if last_first_no and first_no and first_no == last_first_no:
                break
            if first_no:
                last_first_no = first_no
            if page_index > 1:
                used_extra_page = True
            parsed = parse_purchase_book(payload, ask_price=ask_price)
            if page_index == 1:
                page1_api_total = parsed.get("api_total")
            if parsed.get("raw_valid_count"):
                raw_any = True
            if parsed.get("filtered"):
                filtered_any = True
            for order in parsed.get("orders") or []:
                marker = str(order.get("external_id") or f"{order.get('price')}:{order.get('qty')}")
                if marker in seen_ids:
                    continue
                seen_ids.add(marker)
                merged.append(order)
            if page_index == 1 and not raw_any:
                break
            if len(merged) >= 5:
                break
        if not merged and not raw_any and not self.fixture:
            return None
        if not merged and not raw_any:
            return None
        if not raw_any and not merged:
            return None
        merged.sort(key=lambda row: (-row["price"], -row["qty"]))
        listed = sum(row["qty"] for row in merged) if merged else None
        if filtered_any:
            total_qty = listed
        elif not used_extra_page and page1_api_total is not None:
            total_qty = page1_api_total
        else:
            total_qty = listed
        return {
            "orders": merged[:8],
            "top_price": merged[0]["price"] if merged else None,
            "total_qty": total_qty,
            "filtered": filtered_any,
        }


def should_keep_same_day_bid(db_path: str, record: dict[str, Any]) -> bool:
    """求购接口翻页不生效，首页全是专收时会漏掉普通求购；别用在售价盖掉当天已采到的求购价。

    旧求购价高于最新在售底时已失效，仍允许覆盖。
    """
    if record.get("price_kind") != "flash_min":
        return False
    conn = sqlite3.connect(db_path)
    try:
        if not has_price_kind_column(conn):
            return False
        row = conn.execute(
            """
            SELECT price, price_kind
            FROM price_records
            WHERE date = ? AND category = ? AND object_name = ? AND COALESCE(variant, '') = ?
            ORDER BY id DESC
            LIMIT 1
            """,
            (record["price_date"], record["category"], record["object"], record["variant"]),
        ).fetchone()
    finally:
        conn.close()
    return bool(row and row[1] == "bid" and float(row[0]) <= float(record["price"]))


def persist_collected_record(db_path: str, record: dict[str, Any]) -> str:
    """Write one SKU before the next request. A timeout then keeps the rows already saved."""
    if should_keep_same_day_bid(db_path, record):
        # 价格和盘口一起保留：持仓退出价、卖出计划优先读盘口里的求购价。
        results = [{**record, "action": "keep_bid"}]
    else:
        _inserted, _updated, _skipped, results = upsert_price_records(db_path, [record], dry_run=False)
        upsert_market_book(db_path, record, record.get("book") or {}, source_key=SOURCE_KEY)
    external_key = str(record.get("mapping_external_key") or "").strip()
    if external_key:
        mark_source_mappings_seen(db_path, SOURCE_KEY, [external_key])
        mark_source_mappings_matched(db_path, SOURCE_KEY, [external_key])
    if results:
        return str(results[0].get("action") or "skip")
    return "skip"


def collect_records(
    client: YoupinClient,
    targets: list[dict[str, Any]],
    category: str,
    source_name: str,
    price_date: str,
    persist_meta: bool,
    db_path: str,
    commit_each: bool = False,
):
    records = []
    seen = []
    matched = []
    missing = {}
    source_errors = []
    inserted = 0
    updated = 0
    skipped = 0
    book_count = 0
    consecutive_rate_limits = 0
    unattempted_count = 0
    kept_bid_count = 0
    for index, target in enumerate(targets):
        external_key = target["external_key"]
        try:
            quote = client.resolve_quote(target)
            if quote is None:
                missing[external_key] = "悠悠搜索未唯一匹配到该流通款"
                consecutive_rate_limits = 0
                if commit_each:
                    mark_source_mapping_errors(db_path, SOURCE_KEY, {external_key: missing[external_key]})
                continue
            seen.append(external_key)
            if persist_meta and quote.get("template_id") and quote["template_id"] != target.get("template_id"):
                merge_mapping_meta(db_path, external_key, {"template_id": quote["template_id"]})
            try:
                purchase = client.purchase_book(quote.get("template_id") or "", ask_price=quote.get("price"))
            except YoupinError as exc:
                if is_youpin_login_error(exc):
                    purchase = {"orders": [], "top_price": None, "total_qty": None, "filtered": True}
                else:
                    raise
            book = book_from_quote(quote, purchase)
            display, price_kind, _chosen = youpin_display_price(book)
            if display is None:
                missing[external_key] = "悠悠未返回在售或求购价"
                consecutive_rate_limits = 0
                if commit_each:
                    mark_source_mapping_errors(db_path, SOURCE_KEY, {external_key: missing[external_key]})
                continue
            record = {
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
            if commit_each:
                action = persist_collected_record(db_path, record)
                record["action"] = action
                if action == "keep_bid":
                    kept_bid_count += 1
                else:
                    book_count += 1
                if action == "insert":
                    inserted += 1
                elif action == "update":
                    updated += 1
                else:
                    skipped += 1
            records.append(record)
            matched.append(external_key)
            consecutive_rate_limits = 0
        except YoupinError as exc:
            message = str(exc)
            missing[external_key] = message
            source_errors.append({"external_key": external_key, "message": message})
            if commit_each:
                mark_source_mapping_errors(db_path, SOURCE_KEY, {external_key: message})
            if "85100" in message:
                consecutive_rate_limits += 1
                if consecutive_rate_limits >= RATE_LIMIT_ABORT_AFTER:
                    if not matched:
                        raise YoupinError(RATE_LIMIT_ABORT_MESSAGE) from exc
                    # 已有命中：保留写好的价格，剩余 SKU 记为未采，由匹配率判断本轮成败。
                    for rest in targets[index + 1 :]:
                        missing[rest["external_key"]] = RATE_LIMIT_UNATTEMPTED_MESSAGE
                        unattempted_count += 1
                    break
            else:
                consecutive_rate_limits = 0
    return records, seen, matched, missing, source_errors, {
        "inserted": inserted,
        "updated": updated,
        "skipped": skipped,
        "book_count": book_count,
        "unattempted": unattempted_count,
        "kept_bid": kept_bid_count,
    }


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
    # App 匿名接口（api.youpin898.com）行情读无需登录；token 仅保留兼容旧环境，不再必需
    token = read_token()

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
    commit_each = not args.dry_run
    try:
        records, seen, matched, missing, source_errors, live_stats = collect_records(
            client,
            targets,
            args.category,
            args.source_name,
            price_date,
            persist_meta=commit_each and fixture is None,
            db_path=str(db_path),
            commit_each=commit_each,
        )
    except Exception as exc:
        if commit_each:
            written = 0
            conn = sqlite3.connect(str(db_path))
            try:
                row = conn.execute(
                    """
                    SELECT COUNT(*) FROM price_records
                    WHERE date = ? AND category = ? AND source = ?
                    """,
                    (price_date, args.category, args.source_name),
                ).fetchone()
                written = int(row[0] or 0) if row else 0
            finally:
                conn.close()
            if written <= 0:
                mark_source_run_error(str(db_path), SOURCE_KEY, f"悠悠 CS2 价格更新失败：{exc}")
        return emit({"success": False, "message": str(exc)}, 1)

    if commit_each:
        mark_source_mappings_seen(str(db_path), SOURCE_KEY, seen)

    unattempted_count = live_stats["unattempted"]
    stop_note = f"；连续限流提前停止，未采 {unattempted_count} 个" if unattempted_count else ""
    kept_bid_count = live_stats["kept_bid"]
    keep_note = f"；保留当天求购价 {kept_bid_count} 个" if kept_bid_count else ""
    auth_error = collection_auth_failed(matched, targets, source_errors)
    if auth_error:
        auth_error += stop_note
    if not records or auth_error:
        if commit_each:
            mark_source_mapping_errors(str(db_path), SOURCE_KEY, missing)
            if auth_error and not records:
                mark_source_run_error(str(db_path), SOURCE_KEY, auth_error)
        return emit(
            {
                "success": False,
                "message": auth_error or "悠悠未返回可匹配流通款的价格",
                "inserted_count": live_stats["inserted"],
                "updated_count": live_stats["updated"],
                "skipped_count": live_stats["skipped"],
                "book_count": live_stats["book_count"],
                "source_count": len(targets),
                "matched_count": len(matched),
                "source_errors": source_errors,
                "missing_source_objects": sorted({target["object"] for target in targets if target["external_key"] not in matched}),
            },
            1,
        )

    if commit_each:
        inserted = live_stats["inserted"]
        updated = live_stats["updated"]
        skipped = live_stats["skipped"]
        book_count = live_stats["book_count"]
        results = records
        mark_source_mapping_errors(
            str(db_path),
            SOURCE_KEY,
            {key: message for key, message in missing.items() if key not in matched},
        )
    else:
        inserted, updated, skipped, results = upsert_price_records(str(db_path), records, True)
        book_count = 0

    target_objects = {target["object"] for target in targets}
    unmapped_enabled_objects = sorted(enabled_objects - target_objects)
    return emit(
        {
            "success": True,
            "status": "success",
            "message": (
                f"悠悠 CS2 价格更新完成：新增 {inserted}，更新 {updated}，跳过 {skipped}，"
                f"盘口 {book_count}，匹配 {len(matched)}/{len(targets)}{keep_note}{stop_note}"
            ),
            "unattempted_count": unattempted_count,
            "kept_bid_count": kept_bid_count,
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
