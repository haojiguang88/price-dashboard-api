import assert from "node:assert/strict";
import type { AddressInfo } from "net";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import getDb, { closeDatabase, getDatabasePath } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import rejectedOpportunitiesRoutes from "../src/routes/rejectedOpportunitiesRoutes";
import riskControlRoutes from "../src/routes/riskControlRoutes";

const insertRiskRecord = async (db: any, summary: string) => {
  const result = await db.run(
    `INSERT INTO risk_check_records
       (review_type, category_name, object_name, variant_name, system_result, result_reason, summary, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "general_filter",
      "集换社",
      "球星卡",
      "",
      "reject",
      "收购不能直接甩",
      summary,
      "2026-11-27T00:00:00.000Z",
      "2026-11-27T00:00:00.000Z"
    ]
  );
  return Number(result.lastID);
};

const createRejected = async (baseUrl: string, body: Record<string, unknown>) => {
  const response = await fetch(`${baseUrl}/api/rejected-opportunities`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "集换社摁死",
      decision_date: "2026-11-27",
      rejection_reason: "收购不能直接甩给平台",
      ...body
    })
  });
  return { response, payload: await response.json() };
};

test("rejected opportunities link risk check records one-to-one and allow delete after warning data is present", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "price-dashboard-rejected-risk-link-"));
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
  app.use("/api", rejectedOpportunitiesRoutes);
  app.use("/api/risk", riskControlRoutes);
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

    const firstRiskId = await insertRiskRecord(db, "集换社收购不能直接甩");
    const secondRiskId = await insertRiskRecord(db, "另一条风控");

    const created = await createRejected(baseUrl, { risk_check_record_id: firstRiskId });
    assert.equal(created.response.status, 200);
    assert.equal(created.payload.success, true);
    assert.equal(Number(created.payload.data.risk_check_record_id), firstRiskId);
    assert.match(String(created.payload.data.risk_check_record_label), /#\d+ 集换社 \/ 球星卡 · 否决/);
    const rejectedId = created.payload.data.id;

    const duplicate = await createRejected(baseUrl, {
      title: "重复关联",
      risk_check_record_id: firstRiskId
    });
    assert.equal(duplicate.response.status, 409);
    assert.match(String(duplicate.payload.message), /已关联被摁死项目/);

    const listResponse = await fetch(`${baseUrl}/api/risk/check-records`);
    const listPayload = await listResponse.json();
    assert.equal(listResponse.status, 200);
    const linked = (listPayload.data as Array<any>).find((item) => Number(item.id) === firstRiskId);
    assert.equal(Number(linked.rejected_opportunity_id), Number(rejectedId));
    assert.equal(linked.rejected_opportunity_title, "集换社摁死");

    const detailResponse = await fetch(`${baseUrl}/api/risk/check-records/${firstRiskId}`);
    const detailPayload = await detailResponse.json();
    assert.equal(detailResponse.status, 200);
    assert.equal(Number(detailPayload.data.record.rejected_opportunity_id), Number(rejectedId));

    const deleteRejected = await fetch(`${baseUrl}/api/rejected-opportunities/${rejectedId}`, { method: "DELETE" });
    assert.equal(deleteRejected.status, 200);
    assert.equal((await deleteRejected.json()).success, true);

    const rebound = await createRejected(baseUrl, {
      title: "重新关联",
      risk_check_record_id: firstRiskId
    });
    assert.equal(rebound.response.status, 200);
    const reboundId = rebound.payload.data.id;

    const deleteRisk = await fetch(`${baseUrl}/api/risk/check-records/${firstRiskId}`, { method: "DELETE" });
    assert.equal(deleteRisk.status, 200);

    const afterRiskDelete = await db.get(
      "SELECT risk_check_record_id FROM rejected_opportunities WHERE id = ?",
      [reboundId]
    );
    assert.equal(afterRiskDelete.risk_check_record_id, null);

    const stillOpen = await createRejected(baseUrl, {
      title: "另一条风控关联",
      risk_check_record_id: secondRiskId
    });
    assert.equal(stillOpen.response.status, 200);
    assert.equal(Number(stillOpen.payload.data.risk_check_record_id), secondRiskId);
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
