import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import getDb, { closeDatabase, getDatabasePath } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import positionRoutes from "../src/routes/positionRoutes";
import planRoutes from "../src/routes/planRoutes";
import { createTaskCenterRoutes } from "../src/routes/taskCenterRoutes";
import { generateExitLadder } from "../src/utils/exitLadderGenerator";
import { calcBreakevenSellPrice, getCategorySellFeeRate } from "../src/constants/tradingFeePolicy";
import { calcBatchUnitCost } from "../src/utils/marketBook";

const fakeJwt = (expSeconds: number) => {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds, jti: "loop-test" })).toString("base64url");
  return `${header}.${payload}.sig`;
};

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

test("exit ladder keeps integer lots whole and lifts breakeven by sell fee", () => {
  const popmartBreakeven = calcBreakevenSellPrice(100, getCategorySellFeeRate("泡泡玛特"));
  assert.equal(popmartBreakeven, Number((100 / 0.97).toFixed(2)));
  const cs2Breakeven = calcBreakevenSellPrice(200, getCategorySellFeeRate("CS2饰品"));
  assert.equal(cs2Breakeven, Number((200 / 0.98).toFixed(2)));

  const one = generateExitLadder({ unitCost: 100, quantity: 1, categoryName: "泡泡玛特", template: "4321" });
  assert.equal(one.length, 1);
  assert.equal(one[0].plan_quantity, 1);
  assert.equal(one[0].note, "A仓单只止盈");
  assert.equal(one[0].breakeven_price, popmartBreakeven);

  const two = generateExitLadder({ unitCost: 100, quantity: 2, categoryName: "泡泡玛特", template: "4321" });
  assert.deepEqual(two.map((step) => step.plan_quantity), [1, 1]);
  assert.ok(two.every((step) => Number.isInteger(step.plan_quantity)));

  const ten = generateExitLadder({ unitCost: 100, quantity: 10, categoryName: "泡泡玛特", template: "4321" });
  assert.deepEqual(ten.map((step) => step.plan_quantity), [4, 3, 2, 1]);
  assert.equal(ten.reduce((sum, step) => sum + step.plan_quantity, 0), 10);
  assert.ok(ten.every((step) => Number.isInteger(step.plan_quantity)));
  assert.equal(ten[0].net_gain_percent, 10);
  assert.equal(ten[3].net_gain_percent, 40);

  const shortOne = generateExitLadder({ unitCost: 200, quantity: 1, categoryName: "CS2饰品", template: "64" });
  assert.equal(shortOne.length, 1);
  assert.equal(shortOne[0].plan_quantity, 1);
  assert.equal(shortOne[0].breakeven_price, cs2Breakeven);

  const shortTen = generateExitLadder({ unitCost: 200, quantity: 10, categoryName: "CS2饰品", template: "64" });
  assert.deepEqual(shortTen.map((step) => step.plan_quantity), [6, 4]);
  assert.ok(shortTen.every((step) => Number.isInteger(step.plan_quantity)));

  const grams = generateExitLadder({ unitCost: 30, quantity: 12.5, categoryName: "贵金属", template: "4321" });
  const gramSum = Number(grams.reduce((sum, step) => sum + step.plan_quantity, 0).toFixed(2));
  assert.equal(gramSum, 12.5);
  assert.ok(grams.every((step) => Number(step.plan_quantity.toFixed(2)) === step.plan_quantity));
});

test("capital pool, execute-to-position, sell sync and youpin token hot update", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "price-dashboard-capital-loop-"));
  const filename = path.join(directory, "business.db");
  const previousEnv = {
    BUSINESS_DB_PATH: process.env.BUSINESS_DB_PATH,
    ALLOW_DB_CREATE: process.env.ALLOW_DB_CREATE,
    NODE_ENV: process.env.NODE_ENV,
    YOUPIN_TOKEN: process.env.YOUPIN_TOKEN
  };
  process.env.BUSINESS_DB_PATH = filename;
  process.env.ALLOW_DB_CREATE = "true";
  process.env.NODE_ENV = "development";
  delete process.env.YOUPIN_TOKEN;

  const app = express();
  app.use(express.json());
  app.use("/api", positionRoutes);
  app.use("/api", planRoutes);
  app.use("/api", createTaskCenterRoutes());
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
    await seedMasterData(db, "泡泡玛特", "LABUBU", "默认");

    const createPlan = await fetch(`${baseUrl}/api/buying-plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_name: "LABUBU 接货",
        category_name: "泡泡玛特",
        object_name: "LABUBU",
        variant_name: "默认",
        batches: [
          { target_price: 80, plan_quantity: 4, note: "A" },
          { target_price: 70, plan_quantity: 6, note: "B" }
        ]
      })
    });
    const createPlanPayload = await createPlan.json();
    assert.equal(createPlan.status, 200, createPlanPayload.message);
    const buyingPlanId = createPlanPayload.data.id;
    const planDetail = await fetch(`${baseUrl}/api/buying-plans/${buyingPlanId}`);
    const planDetailPayload = await planDetail.json();
    const firstBatchId = planDetailPayload.data.batches[0].id;

    const executePartial = await fetch(`${baseUrl}/api/buying-plans/${buyingPlanId}/execute-to-position`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_batch_id: firstBatchId,
        actual_price: 82,
        actual_quantity: 4,
        batch_date: "2026-12-16",
        buy_fee: 4,
        auto_selling_plan: { enabled: true, template: "4321" }
      })
    });
    const executePartialPayload = await executePartial.json();
    assert.equal(executePartial.status, 200, executePartialPayload.message);
    assert.equal(executePartialPayload.data.buying_plan_status, "in_progress");
    assert.ok(executePartialPayload.data.position_id);
    assert.ok(executePartialPayload.data.selling_plan_id);
    const positionId = executePartialPayload.data.position_id;
    const sellingPlanId = executePartialPayload.data.selling_plan_id;

    const afterPartial = await fetch(`${baseUrl}/api/buying-plans/${buyingPlanId}`);
    const afterPartialPayload = await afterPartial.json();
    assert.equal(afterPartialPayload.data.status, "in_progress");
    assert.equal(afterPartialPayload.data.completed_quantity, 4);

    const executeRest = await fetch(`${baseUrl}/api/buying-plans/${buyingPlanId}/execute-to-position`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actual_price: 75,
        actual_quantity: 6,
        batch_date: "2026-12-16",
        auto_selling_plan: { enabled: true, mode: "merge", template: "64" }
      })
    });
    const executeRestPayload = await executeRest.json();
    assert.equal(executeRest.status, 200, executeRestPayload.message);
    assert.equal(executeRestPayload.data.buying_plan_status, "completed");
    assert.equal(executeRestPayload.data.selling_plan_id, sellingPlanId);

    const sellingPlan = await fetch(`${baseUrl}/api/selling-plans/${sellingPlanId}`);
    const sellingPayload = await sellingPlan.json();
    assert.equal(sellingPayload.data.status, "pending");
    assert.ok((sellingPayload.data.batches || []).length >= 4);

    const poolPut = await fetch(`${baseUrl}/api/positions/capital-pool`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ total_capital_budget: 1000, category_cap_percent: 20 })
    });
    const poolPutPayload = await poolPut.json();
    assert.equal(poolPut.status, 200, JSON.stringify(poolPutPayload));
    assert.equal(poolPutPayload.data.total_capital_budget, 1000);
    assert.ok(poolPutPayload.data.occupied_cost > 0);
    assert.equal(
      poolPutPayload.data.occupied_cost,
      Number((4 * calcBatchUnitCost(82, 4, 4) + 6 * 75).toFixed(2))
    );
    assert.equal(
      poolPutPayload.data.is_plan_over_cash,
      false,
      JSON.stringify({
        pending: poolPutPayload.data.pending_buy_plan_amount,
        available: poolPutPayload.data.available_cash,
        occupied: poolPutPayload.data.occupied_cost
      })
    );
    assert.ok(poolPutPayload.data.category_breakdown[0].is_over_cap);

    const pendingPlan = await fetch(`${baseUrl}/api/buying-plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_name: "超预算挂单",
        category_name: "泡泡玛特",
        object_name: "LABUBU",
        variant_name: "默认",
        batches: [{ target_price: 90, plan_quantity: 20 }]
      })
    });
    assert.equal(pendingPlan.status, 200);
    const poolGet = await fetch(`${baseUrl}/api/positions/capital-pool`);
    const poolGetPayload = await poolGet.json();
    assert.equal(poolGetPayload.data.is_plan_over_cash, true);
    assert.equal(poolGetPayload.data.pending_buy_plan_amount, 1800);

    const batchesResponse = await fetch(`${baseUrl}/api/positions/${positionId}/batches`);
    const batchesPayload = await batchesResponse.json();
    const firstPositionBatch = (batchesPayload.data || [])[0];
    const sellQty = Math.min(2, Number(firstPositionBatch.remaining_quantity || firstPositionBatch.batch_quantity));
    const sellResponse = await fetch(`${baseUrl}/api/positions/${positionId}/sell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        batch_id: firstPositionBatch.id,
        quantity: sellQty,
        price: 120,
        sell_date: "2026-12-16",
        sell_fee: 0,
        sync_selling_plan: true,
        selling_plan_id: sellingPlanId
      })
    });
    const sellPayload = await sellResponse.json();
    assert.equal(sellResponse.status, 200, sellPayload.message);
    assert.equal(sellPayload.data.selling_plan_id, sellingPlanId);

    const sellingAfter = await fetch(`${baseUrl}/api/selling-plans/${sellingPlanId}`);
    const sellingAfterPayload = await sellingAfter.json();
    assert.equal(sellingAfterPayload.data.status, "in_progress");
    assert.ok(sellingAfterPayload.data.completed_quantity >= sellQty);

    const realized = await fetch(`${baseUrl}/api/positions/capital-pool`);
    const realizedPayload = await realized.json();
    assert.ok(realizedPayload.data.realized_net_profit !== 0);

    const expired = await fetch(`${baseUrl}/api/task-center/youpin-token`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: fakeJwt(Math.floor(Date.now() / 1000) - 60) })
    });
    assert.equal(expired.status, 400);

    const validExp = Math.floor(Date.now() / 1000) + 10 * 24 * 3600;
    const saveToken = await fetch(`${baseUrl}/api/task-center/youpin-token`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: `Bearer "${fakeJwt(validExp)}"` })
    });
    const saveTokenPayload = await saveToken.json();
    assert.equal(saveToken.status, 200, saveTokenPayload.message);
    assert.equal(saveTokenPayload.data.status, "ok");
    assert.ok(String(process.env.YOUPIN_TOKEN || "").length > 10);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDatabase();
    if (previousEnv.BUSINESS_DB_PATH === undefined) delete process.env.BUSINESS_DB_PATH;
    else process.env.BUSINESS_DB_PATH = previousEnv.BUSINESS_DB_PATH;
    if (previousEnv.ALLOW_DB_CREATE === undefined) delete process.env.ALLOW_DB_CREATE;
    else process.env.ALLOW_DB_CREATE = previousEnv.ALLOW_DB_CREATE;
    if (previousEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv.NODE_ENV;
    if (previousEnv.YOUPIN_TOKEN === undefined) delete process.env.YOUPIN_TOKEN;
    else process.env.YOUPIN_TOKEN = previousEnv.YOUPIN_TOKEN;
    await rm(directory, { recursive: true, force: true });
  }
});
