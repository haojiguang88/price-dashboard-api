import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import {
  applyIntradayQuotes,
  formatRealtimeFetchError,
  parseRealtimeQuote,
  resolveIntradayTradeDate
} from "../src/services/preciousMetalRefreshService";

const unixAt = (iso: string) => Math.floor(Date.parse(iso) / 1000);

test("pq.json 解析把 Ag(T+D) 转成元/克，黄金和汇率保持原单位", () => {
  const silver = parseRealtimeQuote({
    code: "Ag(T+D)",
    newprice: "9760",
    open: "9700",
    high: "9800",
    low: "9680",
    bidprice: "9758",
    stime: String(unixAt("2026-12-30T12:22:00+08:00"))
  }, 1000);
  const gold = parseRealtimeQuote({
    code: "XAU",
    cur: "3548.14",
    bidprice: "3548.00",
    stime: String(unixAt("2026-12-30T12:22:00+08:00"))
  }, 1);
  const fx = parseRealtimeQuote({
    code: "USDCNH",
    bidprice: "6.662",
    stime: String(unixAt("2026-12-30T12:22:00+08:00"))
  }, 1);

  assert.ok(silver);
  assert.equal(silver.close, 9.76);
  assert.equal(silver.open, 9.7);
  assert.equal(silver.high, 9.8);
  assert.equal(silver.low, 9.68);
  assert.ok(gold);
  assert.equal(gold.close, 3548.14);
  assert.equal(gold.open, 3548.14);
  assert.ok(fx);
  assert.equal(fx.close, 6.662);
});

test("交易日归属覆盖盘中、上金所夜盘、周六凌晨和周末休市", () => {
  assert.equal(resolveIntradayTradeDate("XAUUSD", unixAt("2026-12-30T12:22:00+08:00")), "2026-12-30");
  assert.equal(resolveIntradayTradeDate("SGE_AGTD", unixAt("2026-12-29T21:00:00+08:00")), "2026-12-30");
  assert.equal(resolveIntradayTradeDate("XAUUSD", unixAt("2026-12-26T03:10:00+08:00")), "2026-12-25");
  assert.equal(resolveIntradayTradeDate("USDCNH", unixAt("2026-12-26T03:10:00+08:00")), "2026-12-25");
  assert.equal(resolveIntradayTradeDate("SGE_AGTD", unixAt("2026-12-26T03:10:00+08:00")), null);
  assert.equal(resolveIntradayTradeDate("XAUUSD", unixAt("2026-12-26T07:00:00+08:00")), null);
  assert.equal(resolveIntradayTradeDate("XAUUSD", unixAt("2026-12-27T12:00:00+08:00")), null);
});

test("正式日线不被盘中价覆盖，已有盘中行允许再次刷新", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "pm-refresh-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({ filename, allowCreate: true, initialize: initializeBusinessBaseSchema });
  try {
    const db = await manager.getDb();
    const quoteTime = unixAt("2026-12-30T12:22:00+08:00");
    const payload = {
      items: [
        { code: "XAU", newprice: "3548.14", open: "3530", high: "3555", low: "3520", stime: String(quoteTime) },
        { code: "Ag(T+D)", newprice: "9760", open: "9700", high: "9800", low: "9680", stime: String(quoteTime) },
        { code: "USDCNH", newprice: "6.662", stime: String(quoteTime) }
      ]
    };

    await db.run(
      `INSERT INTO market_anchor_daily_prices
        (symbol, name, market, asset_type, trade_date, open, high, low, close, source, source_label, raw_json)
       VALUES ('XAUUSD', '黄金现货', 'global', 'precious_metal_anchor', '2026-12-30', 3500, 3510, 3490, 3505, 'twelvedata', 'Twelve Data / XAU/USD', ?)`,
      [JSON.stringify({ close: 3505 })]
    );
    await db.run(
      `INSERT INTO market_anchor_daily_prices
        (symbol, name, market, asset_type, trade_date, open, high, low, close, source, source_label, raw_json)
       VALUES ('SGE_AGTD', '白银延期 Ag(T+D)', 'sge', 'precious_metal_anchor', '2026-12-30', 9.5, 9.6, 9.4, 9.55, 'tushare_sge', 'Tushare 上金所 Ag(T+D)', ?)`,
      [JSON.stringify({ intraday: true, quote_time: "2026-12-30T11:00:00+08:00" })]
    );

    const first = await applyIntradayQuotes(db, payload);
    const gold = first.find(item => item.symbol === "XAUUSD");
    const silver = first.find(item => item.symbol === "SGE_AGTD");
    const fx = first.find(item => item.symbol === "USDCNH");
    assert.equal(gold?.action, "kept_official");
    assert.equal(gold?.close, 3505);
    assert.equal(silver?.action, "realtime_updated");
    assert.equal(silver?.close, 9.76);
    assert.equal(fx?.action, "realtime_updated");

    const goldRow = await db.get(
      "SELECT close, raw_json FROM market_anchor_daily_prices WHERE symbol = 'XAUUSD' AND trade_date = '2026-12-30'"
    );
    assert.equal(Number(goldRow.close), 3505);
    assert.equal(JSON.parse(goldRow.raw_json).intraday, undefined);

    const second = await applyIntradayQuotes(db, {
      items: [
        { code: "XAU", newprice: "3600", stime: String(quoteTime) },
        { code: "Ag(T+D)", newprice: "9800", stime: String(quoteTime) },
        { code: "USDCNH", newprice: "6.670", stime: String(quoteTime) }
      ]
    });
    assert.equal(second.find(item => item.symbol === "XAUUSD")?.action, "kept_official");
    assert.equal(second.find(item => item.symbol === "SGE_AGTD")?.close, 9.8);
    const silverRow = await db.get(
      "SELECT close, raw_json FROM market_anchor_daily_prices WHERE symbol = 'SGE_AGTD' AND trade_date = '2026-12-30'"
    );
    assert.equal(Number(silverRow.close), 9.8);
    assert.equal(JSON.parse(silverRow.raw_json).intraday, true);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("正式日线即使价格相同也会覆盖盘中临时行并清掉 intraday", () => {
  const python = process.env.TASK_CENTER_PYTHON || path.join(process.cwd(), ".venv/bin/python");
  const script = `
import importlib.util, json, sqlite3, tempfile, os
from pathlib import Path
spec = importlib.util.spec_from_file_location("precious_metal_market", "scripts/business/precious_metal_market.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
existing = {
    "open": 9.7, "high": 9.8, "low": 9.68, "close": 9.76, "volume": None, "amount": None,
    "raw_json": json.dumps({"intraday": True, "realtime_source": "ytj9999"})
}
official = {
    "open": 9.7, "high": 9.8, "low": 9.68, "close": 9.76, "volume": None, "amount": None,
    "raw_json": json.dumps({"close": 9.76, "trade_date": "20261230"})
}
assert mod.row_changed(existing, official) is True
fd, db_path = tempfile.mkstemp(suffix=".db")
os.close(fd)
conn = mod.connect(db_path)
conn.execute(
    """INSERT INTO market_anchor_daily_prices
       (symbol, name, market, asset_type, trade_date, open, high, low, close, source, source_label, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
    ["SGE_AGTD", "白银延期 Ag(T+D)", "sge", "precious_metal_anchor", "2026-12-30", 9.7, 9.8, 9.68, 9.76, "tushare_sge", "Tushare 上金所 Ag(T+D)", existing["raw_json"]]
)
conn.commit()
result = mod.upsert_items(conn, [{
    "symbol": "SGE_AGTD",
    "name": "白银延期 Ag(T+D)",
    "market": "sge",
    "asset_type": "precious_metal_anchor",
    "trade_date": "2026-12-30",
    "open": 9.7, "high": 9.8, "low": 9.68, "close": 9.76,
    "volume": None, "amount": None,
    "source": "tushare_sge",
    "source_label": "Tushare 上金所 Ag(T+D)",
    "raw_json": official["raw_json"]
}])
row = conn.execute("SELECT raw_json FROM market_anchor_daily_prices WHERE symbol='SGE_AGTD'").fetchone()
assert result["updated"] == 1
assert json.loads(row["raw_json"]).get("intraday") is not True
conn.close()
os.remove(db_path)
print("ok")
`;
  const output = execFileSync(python, ["-c", script], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.match(output, /ok/);
});

test("盘中实时行情网络异常错误提示带出具体原因", () => {
  const tlsReset = Object.assign(new TypeError("fetch failed"), {
    cause: Object.assign(new Error("Client network socket disconnected before secure TLS connection was established"), {
      code: "ECONNRESET"
    })
  });
  const timeoutErr = Object.assign(new Error("The operation was aborted due to timeout"), {
    name: "TimeoutError"
  });
  const httpErr = new Error("融通金实时行情接口返回异常 HTTP 502");

  assert.match(formatRealtimeFetchError(tlsReset), /i\.ytj9999\.com.*ECONNRESET.*代理直连/);
  assert.match(formatRealtimeFetchError(timeoutErr), /i\.ytj9999\.com.*超时/);
  assert.equal(formatRealtimeFetchError(httpErr), "融通金实时行情接口返回异常 HTTP 502");
});
