import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import {
  calcBreakevenSellPrice,
  calcNetExitUnitPrice,
  getCategorySellFeeRate
} from "../src/constants/tradingFeePolicy";
import getDb, { closeDatabase, getDatabasePath } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import positionRoutes from "../src/routes/positionRoutes";
import planRoutes from "../src/routes/planRoutes";

test("tradingFeePolicy computes category fees, breakeven and net exit unit price", () => {
  assert.equal(getCategorySellFeeRate("泡泡玛特"), 0.03);
  assert.equal(getCategorySellFeeRate("CS2饰品"), 0.02);
  assert.equal(getCategorySellFeeRate("贵金属"), 0);
  assert.equal(calcBreakevenSellPrice(102, 0.03), 105.15);
  assert.equal(calcNetExitUnitPrice(110, 0.03), 106.7);
  assert.equal(calcBreakevenSellPrice(100, 0), 100);
});

const seedMasterData = async (db: any, categoryName: string, objectName: string, variantName: string) => {
  await db.run("INSERT OR IGNORE INTO categories (name) VALUES (?)", [categoryName]);
  const category = await db.get("SELECT id FROM categories WHERE name = ?", [categoryName]);
  await db.run("UPDATE categories SET is_archived = 0, archived_at = NULL WHERE id = ?", [category.id]);
  await db.run("INSERT OR IGNORE INTO objects (category_id, name) VALUES (?, ?)", [category.id, objectName]);
  const object = await db.get("SELECT id FROM objects WHERE category_id = ? AND name = ?", [category.id, objectName]);
  await db.run("UPDATE objects SET is_archived = 0, archived_at = NULL WHERE id = ?", [object.id]);
  await db.run("INSERT OR IGNORE INTO variants (object_id, name) VALUES (?, ?)", [object.id, variantName]);
  const variant = await db.get("SELECT id FROM variants WHERE object_id = ? AND name = ?", [object.id, variantName]);
  await db.run("UPDATE variants SET is_archived = 0, archived_at = NULL WHERE id = ?", [variant.id]);
  return { category, object, variant };
};

test("positions and plans expose bid-based net exit, lock state and trigger context", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "price-dashboard-exit-loop-"));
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
  app.use("/api", positionRoutes);
  app.use("/api", planRoutes);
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

    await db.run("DELETE FROM buying_plans");
    await db.run("DELETE FROM selling_plans");
    await db.run("DELETE FROM position_batches");
    await db.run("DELETE FROM positions");
    await db.run("DELETE FROM sell_records");
    await db.run("DELETE FROM ended_positions");

    await seedMasterData(db, "泡泡玛特", "LABUBU", "默认");
    await seedMasterData(db, "CS2饰品", "AK-47", "红线");

    const createBatch = await fetch(`${baseUrl}/api/position-batches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_name: "泡泡玛特",
        object_name: "LABUBU",
        variant_name: "默认",
        batch_price: 100,
        batch_quantity: 5,
        batch_date: "2026-12-01",
        buy_fee: 10,
        unlock_at: "2099-12-31T15:30"
      })
    });
    const createPayload = await createBatch.json();
    assert.equal(createBatch.status, 200, createPayload.message);
    assert.equal(createPayload.status, "success");
    const positionId = createPayload.data.position_id;
    const lockedBatchId = createPayload.id;

    const unlockedBatch = await fetch(`${baseUrl}/api/position-batches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_name: "泡泡玛特",
        object_name: "LABUBU",
        variant_name: "默认",
        batch_price: 100,
        batch_quantity: 2,
        batch_date: "2026-12-02",
        buy_fee: 0,
        unlock_at: ""
      })
    });
    const unlockedPayload = await unlockedBatch.json();
    assert.equal(unlockedBatch.status, 200, unlockedPayload.message);
    const unlockedBatchId = unlockedPayload.id;

    await db.run(
      `INSERT INTO market_book_snapshots
         (category, object_name, variant, date, source_key, flash_min_price, flash_selling_qty, ask_qty, bid_qty, bid_price, display_price, price_kind, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ["泡泡玛特", "LABUBU", "默认", "2026-12-15", "qiandao_popmart", 120, 8, 8, 1, 110, 110, "avg_deal", "2026-12-15T10:00:00.000Z"]
    );
    await db.run(
      `INSERT INTO price_records (date, category, object_name, variant, price, source)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["2026-12-15", "泡泡玛特", "LABUBU", "默认", 118, "manual"]
    );

    const positionsResponse = await fetch(`${baseUrl}/api/positions`);
    const positionsPayload = await positionsResponse.json();
    assert.equal(positionsResponse.status, 200);
    const position = (positionsPayload.data || []).find((item: any) => String(item.id) === String(positionId));
    assert.ok(position, "created position should appear in GET /api/positions");
    assert.equal(position.sell_fee_rate, 0.03);
    assert.ok(Math.abs(Number(position.avg_price) - 710 / 7) < 1e-6);
    assert.equal(position.breakeven_price, calcBreakevenSellPrice(Number(position.avg_price), 0.03));
    assert.equal(position.bid_price, 110);
    assert.equal(position.bid_qty, 1);
    assert.equal(position.ask_price, 120);
    assert.equal(position.exit_price_source, "bid");
    assert.equal(position.gross_exit_price, 110);
    assert.equal(position.net_exit_price, Number((110 * 0.97).toFixed(2)));
    assert.equal(position.low_bid_liquidity, true);
    assert.equal(position.locked_quantity, 5);
    assert.equal(position.unlocked_quantity, 2);
    assert.equal(position.next_unlock_at, "2099-12-31T15:30");
    assert.ok(position.net_profit !== null);

    const batchesResponse = await fetch(`${baseUrl}/api/positions/${positionId}/batches`);
    const batchesPayload = await batchesResponse.json();
    const lockedRow = (batchesPayload.data || []).find((item: any) => String(item.id) === String(lockedBatchId));
    const unlockedRow = (batchesPayload.data || []).find((item: any) => String(item.id) === String(unlockedBatchId));
    assert.equal(lockedRow.is_locked, true);
    assert.equal(lockedRow.buy_fee, 10);
    assert.equal(unlockedRow.is_locked, false);

    const sellResponse = await fetch(`${baseUrl}/api/positions/${positionId}/sell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        batch_id: unlockedBatchId,
        quantity: 1,
        price: 110,
        sell_date: "2026-12-15",
        sell_fee: 3.3
      })
    });
    const sellPayload = await sellResponse.json();
    assert.equal(sellResponse.status, 200, sellPayload.message);
    assert.equal(sellPayload.data.sell_fee, 3.3);
    assert.equal(Number(sellPayload.data.profit.toFixed(2)), Number((110 - 3.3 - 100).toFixed(2)));
    const sellRecord = await db.get("SELECT sell_fee, profit FROM sell_records ORDER BY id DESC LIMIT 1");
    assert.equal(sellRecord.sell_fee, 3.3);

    await db.run(
      `INSERT INTO market_book_snapshots
         (category, object_name, variant, date, source_key, flash_min_price, flash_selling_qty, ask_qty, bid_qty, bid_price, display_price, price_kind, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ["CS2饰品", "AK-47", "红线", "2026-12-15", "youpin_cs2", 210, 4, 4, 6, 205, 205, "avg_deal", "2026-12-15T10:00:00.000Z"]
    );

    const buyPlan = await fetch(`${baseUrl}/api/buying-plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_name: "LABUBU 接货",
        category_name: "泡泡玛特",
        object_name: "LABUBU",
        variant_name: "默认",
        status: "pending",
        batches: [{ target_price: 115, plan_quantity: 2 }]
      })
    });
    const buyPlanPayload = await buyPlan.json();
    assert.equal(buyPlan.status, 200, buyPlanPayload.message);

    const sellPlan = await fetch(`${baseUrl}/api/selling-plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_name: "AK 止盈",
        category_name: "CS2饰品",
        object_name: "AK-47",
        variant_name: "红线",
        status: "pending",
        batches: [{ target_price: 200, plan_quantity: 1 }]
      })
    });
    const sellPlanPayload = await sellPlan.json();
    assert.equal(sellPlan.status, 200, sellPlanPayload.message);

    const buyingList = await fetch(`${baseUrl}/api/buying-plans`);
    const buyingPayload = await buyingList.json();
    const buyItem = (buyingPayload.data || []).find((item: any) => item.plan_name === "LABUBU 接货");
    assert.equal(buyItem.market_context.reference_source, "ask");
    assert.equal(buyItem.market_context.reference_price, 120);
    assert.equal(buyItem.market_context.next_trigger_price, 115);
    assert.equal(buyItem.market_context.trigger_state, "near");

    const sellingList = await fetch(`${baseUrl}/api/selling-plans`);
    const sellingPayload = await sellingList.json();
    const sellItem = (sellingPayload.data || []).find((item: any) => item.plan_name === "AK 止盈");
    assert.equal(sellItem.market_context.reference_source, "bid");
    assert.equal(sellItem.market_context.reference_price, 205);
    assert.equal(sellItem.market_context.trigger_state, "triggered");
    assert.equal(sellItem.market_context.net_next_trigger_price, Number((200 * 0.98).toFixed(2)));

    const buyAlerts = await fetch(`${baseUrl}/api/buying-plans/price-alerts`);
    const buyAlertsPayload = await buyAlerts.json();
    assert.equal(buyAlerts.status, 200);
    assert.ok((buyAlertsPayload.data.items || []).some((item: any) => item.plan_name === "LABUBU 接货"));

    const sellAlerts = await fetch(`${baseUrl}/api/selling-plans/price-alerts`);
    const sellAlertsPayload = await sellAlerts.json();
    assert.equal(sellAlerts.status, 200);
    assert.ok((sellAlertsPayload.data.items || []).some((item: any) => item.plan_name === "AK 止盈"));
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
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
