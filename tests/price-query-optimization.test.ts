import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import getDb, { closeDatabase, getDatabasePath } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import priceRoutes from "../src/routes/priceRoutes";
import { attachDailyTradeVolumes, attachMarketBooks } from "../src/services/marketBookService";

const insertSnapshot = async (
  db: any,
  row: {
    category: string;
    object_name: string;
    variant: string | null;
    date: string;
    bid_price: number;
    source_key?: string;
  }
) => {
  const result = await db.run(
    `INSERT INTO market_book_snapshots
       (category, object_name, variant, date, source_key, bid_price, bid_qty, display_price, price_kind, captured_at)
     VALUES (?, ?, ?, ?, ?, ?, 3, ?, 'bid', ?)`,
    [
      row.category,
      row.object_name,
      row.variant,
      row.date,
      row.source_key || "qiandao_popmart",
      row.bid_price,
      row.bid_price,
      `${row.date}T12:00:00+08:00`
    ]
  );
  return Number(result.lastID);
};

test("attachMarketBooks maps multi-day books and trade counts for empty and named variants", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "price-query-books-"));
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

    const emptySnapshotA = await insertSnapshot(db, {
      category: "泡泡玛特",
      object_name: "嘎子姐",
      variant: "",
      date: "2026-12-01",
      bid_price: 500
    });
    const emptySnapshotB = await insertSnapshot(db, {
      category: "泡泡玛特",
      object_name: "嘎子姐",
      variant: "",
      date: "2026-12-03",
      bid_price: 510
    });
    const namedSnapshot = await insertSnapshot(db, {
      category: "泡泡玛特",
      object_name: "Zsiga",
      variant: "姜饼人",
      date: "2026-12-02",
      bid_price: 1137
    });
    await db.run(
      `INSERT INTO market_book_levels (snapshot_id, side, price, qty)
       VALUES (?, 'bid', 500, 3), (?, 'bid', 510, 4), (?, 'bid', 1137, 16)`,
      [emptySnapshotA, emptySnapshotB, namedSnapshot]
    );
    await db.run(
      `INSERT INTO market_trades
         (external_id, category, object_name, variant, source_key, traded_at, trade_date, price, qty)
       VALUES
         ('t-empty-1', '泡泡玛特', '嘎子姐', '', 'qiandao_popmart', '2026-12-01T10:00:00+08:00', '2026-12-01', 500, 2),
         ('t-empty-2', '泡泡玛特', '嘎子姐', '', 'qiandao_popmart', '2026-12-01T11:00:00+08:00', '2026-12-01', 501, 1),
         ('t-empty-3', '泡泡玛特', '嘎子姐', '', 'qiandao_popmart', '2026-12-03T10:00:00+08:00', '2026-12-03', 510, 5),
         ('t-named-1', '泡泡玛特', 'Zsiga', '姜饼人', 'qiandao_popmart', '2026-12-02T10:00:00+08:00', '2026-12-02', 1137, 8)`
    );

    const attached = await attachMarketBooks(db, [
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-12-01", source: "千岛泡泡玛特" },
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-12-02", source: "千岛泡泡玛特" },
      { category: "泡泡玛特", object_name: "嘎子姐", variant: null as unknown as string, date: "2026-12-03", source: "千岛泡泡玛特" },
      { category: "泡泡玛特", object_name: "Zsiga", variant: "姜饼人", date: "2026-12-02", source: "千岛泡泡玛特" },
      { category: "泡泡玛特", object_name: "Zsiga", variant: "姜饼人", date: "2026-12-04", source: "千岛泡泡玛特" }
    ]);

    assert.equal(attached[0].book?.bid_price, 500);
    assert.equal(attached[0].book?.trade_count, 2);
    assert.equal(attached[0].book?.bid_levels[0]?.qty, 3);
    assert.equal(attached[1].book, null);
    assert.equal(attached[2].book?.bid_price, 510);
    assert.equal(attached[2].book?.trade_count, 1);
    assert.equal(attached[3].book?.bid_price, 1137);
    assert.equal(attached[3].book?.trade_count, 1);
    assert.equal(attached[4].book, null);

    const volumes = await attachDailyTradeVolumes(db, [
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-12-01" },
      { category: "泡泡玛特", object_name: "嘎子姐", variant: "", date: "2026-12-03" },
      { category: "泡泡玛特", object_name: "Zsiga", variant: "姜饼人", date: "2026-12-02" }
    ]);
    assert.equal(volumes[0].trade_volume, 3);
    assert.equal(volumes[1].trade_volume, 5);
    assert.equal(volumes[2].trade_volume, 8);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("price record query date filters and insights cache invalidation", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "price-query-http-"));
  const filename = path.join(directory, "business.db");
  const previousEnv = {
    BUSINESS_DB_PATH: process.env.BUSINESS_DB_PATH,
    ALLOW_DB_CREATE: process.env.ALLOW_DB_CREATE,
    NODE_ENV: process.env.NODE_ENV
  };
  process.env.BUSINESS_DB_PATH = filename;
  process.env.ALLOW_DB_CREATE = "true";
  process.env.NODE_ENV = "development";

  const app = express();
  app.use(express.json());
  app.use("/api", priceRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const db = await getDb();
    assert.equal(getDatabasePath(), filename);
    await runMigrations(filename);

    await db.run("INSERT OR IGNORE INTO categories (name) VALUES ('游戏机')");
    const category = await db.get("SELECT id FROM categories WHERE name = '游戏机'");
    await db.run("INSERT OR IGNORE INTO objects (category_id, name) VALUES (?, 'PS5国行数字slim')", [category.id]);
    await db.run(
      `INSERT INTO price_records (date, category, object_name, variant, price, source, created_at, updated_at)
       VALUES
         ('2026-12-01', '游戏机', 'PS5国行数字slim', '', 3000, '档口', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('2026-12-10', '游戏机', 'PS5国行数字slim', '', 3100, '档口', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('2026-12-20', '游戏机', 'PS5国行数字slim', '', 3200, '档口', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
    );

    const invalid = await fetch(`${baseUrl}/api/price-records?category=${encodeURIComponent("游戏机")}&start_date=2026-13-01`);
    assert.equal(invalid.status, 400);

    const ranged = await fetch(
      `${baseUrl}/api/price-records?category=${encodeURIComponent("游戏机")}&start_date=2026-12-05&end_date=2026-12-15`
    );
    assert.equal(ranged.status, 200);
    const rangedPayload = await ranged.json();
    assert.equal(rangedPayload.status, "success");
    assert.deepEqual(
      rangedPayload.data.map((row: { date: string }) => String(row.date).slice(0, 10)),
      ["2026-12-10"]
    );

    const unfiltered = await fetch(`${baseUrl}/api/price-records?category=${encodeURIComponent("游戏机")}`);
    const unfilteredPayload = await unfiltered.json();
    assert.equal(unfilteredPayload.data.length, 3);

    const firstInsights = await fetch(`${baseUrl}/api/price-records/insights`);
    const firstPayload = await firstInsights.json();
    const baselineRecords = Number(firstPayload.data.overview.total_records);
    assert.ok(baselineRecords >= 3);

    await db.run(
      `INSERT INTO price_records (date, category, object_name, variant, price, source, created_at, updated_at)
       VALUES ('2026-12-21', '游戏机', 'PS5国行数字slim', '', 3300, '档口', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
    );
    const cachedInsights = await fetch(`${baseUrl}/api/price-records/insights`);
    const cachedPayload = await cachedInsights.json();
    assert.equal(cachedPayload.data.overview.total_records, baselineRecords, "60 秒内应继续返回缓存结果");

    const refreshed = await fetch(`${baseUrl}/api/price-records/insights?refresh=1`);
    const refreshedPayload = await refreshed.json();
    assert.equal(refreshedPayload.data.overview.total_records, baselineRecords + 1);

    const created = await fetch(`${baseUrl}/api/price-records`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: "2026-12-22",
        category_name: "游戏机",
        object_name: "PS5国行数字slim",
        variant_name: "",
        price: 3400,
        source: "档口",
        note: ""
      })
    });
    assert.equal(created.status, 200);
    const afterWrite = await fetch(`${baseUrl}/api/price-records/insights`);
    const afterWritePayload = await afterWrite.json();
    assert.equal(afterWritePayload.data.overview.total_records, baselineRecords + 2);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDatabase();
    if (previousEnv.BUSINESS_DB_PATH === undefined) delete process.env.BUSINESS_DB_PATH;
    else process.env.BUSINESS_DB_PATH = previousEnv.BUSINESS_DB_PATH;
    if (previousEnv.ALLOW_DB_CREATE === undefined) delete process.env.ALLOW_DB_CREATE;
    else process.env.ALLOW_DB_CREATE = previousEnv.ALLOW_DB_CREATE;
    if (previousEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv.NODE_ENV;
    await rm(directory, { recursive: true, force: true });
  }
});
