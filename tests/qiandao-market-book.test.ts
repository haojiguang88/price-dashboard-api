import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import {
  attachDailyTradeVolumes,
  attachMarketBooks,
  listMarketTrades,
  loadQiandaoThirtyDayVolumeRanking,
  shouldAttachQiandaoDailyVolume,
  shiftDateKey
} from "../src/services/marketBookService";

const pythonBin = path.join(__dirname, "..", ".venv", "bin", "python");
const bookScriptDir = path.join(__dirname, "..", "scripts", "business");

test("parses Qiandao App BUY/SELL summary and 365-day volume curve", () => {
  const result = spawnSync(pythonBin, ["-c", `
from qiandao_book import book_from_stock_summaries, choose_display_price, parse_price_line, parse_stock_order_summary
buy = {
  "code": "0",
  "data": {
    "summery": {
      "stockOrders": [
        {"id": "b1", "price": 244, "amount": "1", "userId": "u1"},
        {"id": "b2", "price": 240, "amount": "4", "userId": "u2"},
        {"id": "b3", "price": 230, "amount": "1", "userId": "u3"}
      ],
      "totalAmount": "16",
      "price": 244
    },
    "totalCount": "9",
    "hasMore": False
  }
}
sell = {
  "code": "0",
  "data": {
    "summery": {
      "stockOrders": [
        {"id": "s1", "price": 250, "amount": "1", "userId": "s1"},
        {"id": "s2", "price": 251, "amount": "1", "userId": "s2"}
      ],
      "totalAmount": "338",
      "price": 250
    },
    "totalCount": "276",
    "hasMore": True
  }
}
parsed_buy = parse_stock_order_summary(buy, "bid")
assert parsed_buy["total_qty"] == 16
assert parsed_buy["top_price"] == 244
assert len(parsed_buy["orders"]) == 3
book = book_from_stock_summaries(buy, sell)
book["flash"] = {"min_price": 252, "selling_qty": 400}
chosen = choose_display_price(book)
assert chosen["bid_price"] == 244
assert chosen["bid_qty"] == 16
assert chosen["ask_qty"] == 400
assert chosen["flash_selling_qty"] == 400
assert chosen["price_kind"] == "bid"
assert chosen["display_price"] == 244
curve = parse_price_line({
  "data": {
    "prices": [
      {"bucketStr": "2026-10-04", "price": 317.9, "tradingVolume": 0},
      {"bucketStr": "2026-10-05", "price": 347.4, "tradingVolume": 151},
      {"bucketStr": "2026-11-22", "price": 246.3, "tradingVolume": 45}
    ],
    "spuInfo": {"id": "915985249635145047", "name": "毛球"}
  }
})
assert curve["name"] == "毛球"
assert [row["date"] for row in curve["rows"]] == ["2026-10-05", "2026-11-22"]
assert curve["rows"][0]["qty"] == 151
print("ok")
`], { cwd: bookScriptDir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(String(result.stdout), /ok/);
});

test("parses Qiandao flash/ask/bid book and prefers bid as display price", () => {
  const result = spawnSync(pythonBin, ["-c", `
from qiandao_book import choose_display_price, detect_sweep, parse_revived_book, parse_spu_html
html = '''<html><script type="application/json" data-nuxt-data="nuxt-app">[{"totalSellingMount":502,"minPrice":522,"shops":[{"name":"千岛闪购潮玩"}]},{"strikePrice":522.67},{"id":"s1","direction":"STOCK_ORDER_DIRECTION_SELL","price":522,"amount":5,"ownerId":"a"},{"id":"s2","direction":"STOCK_ORDER_DIRECTION_SELL","price":524,"amount":1,"ownerId":"b"},{"id":"s3","direction":"STOCK_ORDER_DIRECTION_SELL","price":522,"amount":2,"ownerId":"c"}]</script></html>'''
parsed = parse_spu_html(html)
chosen_html = choose_display_price(parsed)
assert chosen_html["flash_selling_qty"] == 502
assert chosen_html["flash_min_price"] == 522
assert chosen_html["ask_qty"] == 502
assert chosen_html["price_kind"] == "flash_min"
assert chosen_html["display_price"] == 522
book = parse_revived_book([
  {"totalSellingMount": 502, "minPrice": 522, "shops": [{"name": "千岛闪购潮玩"}]},
  {"strikePrice": 522.67},
  {"id": "s1", "direction": "STOCK_ORDER_DIRECTION_SELL", "price": 522, "amount": 5, "ownerId": "a"},
  {"id": "s2", "direction": "STOCK_ORDER_DIRECTION_SELL", "price": 524, "amount": 1, "ownerId": "b"},
  {"id": "s3", "direction": "STOCK_ORDER_DIRECTION_SELL", "price": 522, "amount": 2, "ownerId": "c"},
  {"id": "b1", "direction": "STOCK_ORDER_DIRECTION_BUY", "price": 500, "amount": 3, "ownerId": "d"},
  {"id": "b2", "direction": "STOCK_ORDER_DIRECTION_BUY", "price": 498, "amount": 8, "ownerId": "e"},
])
chosen = choose_display_price(book)
assert chosen["flash_selling_qty"] == 502
assert chosen["flash_min_price"] == 522
assert chosen["ask_qty"] == 502
assert chosen["bid_price"] == 500
assert chosen["bid_qty"] == 11
assert chosen["price_kind"] == "bid"
assert chosen["display_price"] == 500
ask_522 = next(level for level in chosen["ask_levels"] if level["price"] == 522)
assert ask_522["qty"] == 7
assert detect_sweep([
  {"buyer_account_id": "x", "qty": 5, "traded_at": "2026-09-14T10:00:00+08:00"},
  {"buyer_account_id": "x", "qty": 5, "traded_at": "2026-09-14T10:01:00+08:00"},
  {"buyer_account_id": "x", "qty": 5, "traded_at": "2026-09-14T10:02:00+08:00"},
]) == 1
assert detect_sweep([
  {"buyer_account_id": "x", "qty": 5, "traded_at": "2026-09-14T10:00:00+08:00"},
]) == 0
assert detect_sweep([
  {"buyer_account_id": "y", "qty": 30, "traded_at": "2026-10-11T16:00:00+08:00"},
]) == 1
assert detect_sweep([
  {"buyer_account_id": "y", "qty": 10, "traded_at": "2026-10-11T16:00:00+08:00"},
  {"buyer_account_id": "y", "qty": 10, "traded_at": "2026-10-11T16:01:00+08:00"},
  {"buyer_account_id": "y", "qty": 10, "traded_at": "2026-10-11T16:02:00+08:00"},
]) == 1
assert detect_sweep([
  {"buyer_account_id": "y", "qty": 29, "traded_at": "2026-10-11T16:00:00+08:00"},
]) == 0
print("ok")
`], { cwd: bookScriptDir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(String(result.stdout), /ok/);
});

test("upserts market book snapshots by day and dedupes trades", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "qiandao-market-book-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });
  try {
    await manager.getDb();
    await runMigrations(filename);
    const upsert = spawnSync(pythonBin, ["-c", `
from qiandao_book import upsert_market_book
record = {"category": "泡泡玛特", "object": "嘎子姐", "variant": "", "price_date": "2026-09-14"}
book = {
  "avg_deal_price": 522.67,
  "flash": {"min_price": 522, "selling_qty": 502, "shop_name": "千岛闪购潮玩"},
  "ask_orders": [{"price": 522, "qty": 5, "external_id": "s1"}, {"price": 524, "qty": 1, "external_id": "s2"}],
  "bid_orders": [{"price": 500, "qty": 3, "external_id": "b1"}],
  "trades": [
    {"external_id": "t1", "price": 522, "qty": 5, "traded_at": "2026-09-14T10:00:00+08:00", "trade_date": "2026-09-14", "buyer_account_id": "acct-1", "seller_account_id": "shop"},
    {"external_id": "t2", "price": 522, "qty": 5, "traded_at": "2026-09-14T10:01:00+08:00", "trade_date": "2026-09-14", "buyer_account_id": "acct-1", "seller_account_id": "shop"},
    {"external_id": "t3", "price": 522, "qty": 5, "traded_at": "2026-09-14T10:02:00+08:00", "trade_date": "2026-09-14", "buyer_account_id": "acct-1", "seller_account_id": "shop"},
  ],
}
upsert_market_book(${JSON.stringify(filename)}, record, book)
book["flash"] = {"min_price": 522, "selling_qty": 400, "shop_name": "千岛闪购潮玩"}
upsert_market_book(${JSON.stringify(filename)}, record, book)
print("ok")
`], { cwd: bookScriptDir, encoding: "utf8" });
    assert.equal(upsert.status, 0, upsert.stderr || upsert.stdout);

    const db = await manager.getDb();
    const snapshot = await db.get(
      `SELECT display_price, price_kind, flash_selling_qty, bid_price, bid_qty, sweep_hint
       FROM market_book_snapshots
       WHERE object_name = '嘎子姐' AND date = '2026-09-14'`
    );
    assert.equal(snapshot.display_price, 500);
    assert.equal(snapshot.price_kind, "bid");
    assert.equal(snapshot.flash_selling_qty, 400);
    assert.equal(snapshot.bid_price, 500);
    assert.equal(snapshot.bid_qty, 3);
    assert.equal(snapshot.sweep_hint, 1);

    const snapshotCount = await db.get<{ count: number }>("SELECT COUNT(*) AS count FROM market_book_snapshots");
    const tradeCount = await db.get<{ count: number }>("SELECT COUNT(*) AS count FROM market_trades");
    assert.equal(snapshotCount?.count, 1);
    assert.equal(tradeCount?.count, 3);

    const attached = await attachMarketBooks(db, [{
      category: "泡泡玛特",
      object_name: "嘎子姐",
      variant: "",
      date: "2026-09-14",
      price: 500
    }]);
    assert.equal(attached[0].book?.flash_selling_qty, 400);
    assert.equal(attached[0].book?.trade_count, 3);
    assert.equal(attached[0].book?.sweep_hint, true);

    const trades = await listMarketTrades(db, {
      category: "泡泡玛特",
      object_name: "嘎子姐",
      date: "2026-09-14"
    });
    assert.equal(trades.pagination.total, 3);
    assert.equal(trades.data[0].buyer_account_id, "acct-1");

    const empty = await attachMarketBooks(db, [{
      category: "游戏机",
      object_name: "Switch OLED日版红蓝",
      variant: "",
      date: "2026-09-14"
    }]);
    assert.equal(empty[0].book, null);

    const withVolume = await attachDailyTradeVolumes(db, [
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-09-14" },
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-09-15" }
    ]);
    assert.equal(withVolume[0].trade_volume, 15);
    assert.equal(withVolume[1].trade_volume, 0);

    await db.run(
      `INSERT INTO market_trades
         (external_id, category, object_name, variant, source_key, traded_at, trade_date, price, qty, created_at, updated_at)
       VALUES ('p1', '宝可梦', '30周年庆典统计', '30周年庆典统计', 'qiandao_popmart', '2026-10-11T10:00:00+08:00', '2026-10-11', 398, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
    );
    const pokemonVolume = await attachDailyTradeVolumes(db, [
      { category: "宝可梦", object_name: "30周年庆典统计", variant: "30周年庆典统计", date: "2026-10-11" },
      { category: "宝可梦", object_name: "30周年庆典统计", variant: "30周年庆典统计", date: "2026-10-12" }
    ]);
    assert.equal(pokemonVolume[0].trade_volume, 4);
    assert.equal(pokemonVolume[1].trade_volume, 0);
    assert.equal(shouldAttachQiandaoDailyVolume("宝可梦"), true);
    assert.equal(shouldAttachQiandaoDailyVolume("游戏机"), false);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("keeps App bid when a later HTML scrape omits buy orders", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "qiandao-keep-bid-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });
  try {
    await manager.getDb();
    await runMigrations(filename);
    const upsert = spawnSync(pythonBin, ["-c", `
from qiandao_book import upsert_market_book
record = {"category": "泡泡玛特", "object": "小甜心", "variant": "", "price_date": "2026-11-23"}
upsert_market_book(${JSON.stringify(filename)}, record, {
  "bid_qty_total": 99,
  "bid_price_top": 103,
  "bid_orders": [{"price": 103, "qty": 50}, {"price": 102, "qty": 49}],
  "ask_qty_total": 20,
  "flash": {"min_price": 110, "selling_qty": 20},
})
html_only = upsert_market_book(${JSON.stringify(filename)}, record, {
  "flash": {"min_price": 111, "selling_qty": 18},
})
assert html_only["bid_qty"] == 99
assert html_only["bid_price"] == 103
assert html_only["price_kind"] == "bid"
assert html_only["flash_min_price"] == 111
assert html_only["flash_selling_qty"] == 18
print("ok")
`], { cwd: bookScriptDir, encoding: "utf8" });
    assert.equal(upsert.status, 0, upsert.stderr || upsert.stdout);
    const db = await manager.getDb();
    const snapshot = await db.get(
      `SELECT bid_qty, bid_price, flash_min_price, flash_selling_qty, price_kind
       FROM market_book_snapshots
       WHERE object_name = '小甜心' AND date = '2026-11-23'`
    );
    assert.equal(snapshot.bid_qty, 99);
    assert.equal(snapshot.bid_price, 103);
    assert.equal(snapshot.flash_min_price, 111);
    assert.equal(snapshot.flash_selling_qty, 18);
    assert.equal(snapshot.price_kind, "bid");
    const bidLevels = await db.get<{ count: number }>(
      `SELECT COUNT(*) AS count FROM market_book_levels
       WHERE snapshot_id = (SELECT id FROM market_book_snapshots WHERE object_name = '小甜心')
         AND side = 'bid'`
    );
    assert.equal(bidLevels?.count, 2);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("ranks Qiandao 30-day volume by qty and compares the previous window", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "qiandao-volume-rank-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });
  try {
    await manager.getDb();
    await runMigrations(filename);
    const db = await manager.getDb();
    const asOf = "2026-11-21";
    const recent = shiftDateKey(asOf, -2);
    const older = shiftDateKey(asOf, -40);
    await db.run(
      `INSERT INTO market_trades
         (external_id, category, object_name, variant, source_key, traded_at, trade_date, price, qty, created_at, updated_at)
       VALUES
         ('hot-1', '泡泡玛特', '福袋专属', '飞行员', 'qiandao_popmart', ?, ?, 4000, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('hot-2', '泡泡玛特', '福袋专属', '飞行员', 'qiandao_popmart', ?, ?, 4000, 8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('latte-now', '泡泡玛特', '福袋专属', '拿铁', 'qiandao_popmart', ?, ?, 2200, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('old-1', '泡泡玛特', '福袋专属', '拿铁', 'qiandao_popmart', ?, ?, 2200, 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('poke-1', '宝可梦', '30周年庆典统计', '30周年庆典统计', 'qiandao_popmart', ?, ?, 398, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('game-1', '游戏机', 'PS5 Pro国行数字', '', 'dongxu_game_console', ?, ?, 8200, 9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        `${recent}T10:00:00+08:00`, recent,
        `${recent}T12:00:00+08:00`, recent,
        `${recent}T09:00:00+08:00`, recent,
        `${older}T10:00:00+08:00`, older,
        `${recent}T11:00:00+08:00`, recent,
        `${recent}T11:00:00+08:00`, recent
      ]
    );

    const ranking = await loadQiandaoThirtyDayVolumeRanking(db, { asOfDate: asOf });
    assert.equal(ranking.length, 3);
    assert.equal(ranking[0].variant_name, "飞行员");
    assert.equal(ranking[0].qty_30d, 18);
    assert.equal(ranking[0].qty_prev_30d, 0);
    const latte = ranking.find((item) => item.variant_name === "拿铁");
    assert.ok(latte);
    assert.equal(latte.qty_30d, 5);
    assert.equal(latte.qty_prev_30d, 50);
    assert.equal(latte.qty_change, -45);
    assert.equal(ranking[2].category_name, "宝可梦");
    assert.equal(ranking[2].qty_30d, 4);
    assert.ok(!ranking.some((item) => item.category_name === "游戏机"));
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
