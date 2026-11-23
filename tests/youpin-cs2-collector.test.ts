import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import {
  YOUPIN_CS2_CATALOG,
  YOUPIN_CS2_CATEGORY_NAME,
  YOUPIN_CS2_SOURCE_KEY,
  YOUPIN_CS2_SOURCE_NAME,
  YOUPIN_CS2_TASK_KEY
} from "../src/constants/youpinCs2Catalog";
import { runMigrations } from "../src/migrations";

const FIXTURE = path.join(process.cwd(), "tests/fixtures/youpin-cs2-templates.json");
const SCRIPT = path.join(process.cwd(), "scripts/business/youpin_cs2.py");
const PYTHON_BIN = [
  process.env.TASK_CENTER_PYTHON,
  path.join(process.cwd(), ".venv/bin/python"),
  "python3"
].find((value) => value && (value === "python3" || existsSync(value))) || "python3";

const runScript = (dbPath: string, extra: string[] = []) => {
  const result = spawnSync(
    PYTHON_BIN,
    [SCRIPT, "--db", dbPath, "--fixture", FIXTURE, "--date", "2026-11-23", ...extra],
    { encoding: "utf8" }
  );
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  const lines = (result.stdout || "").trim().split("\n").filter(Boolean);
  let payload: any = null;
  try {
    payload = JSON.parse(lines[lines.length - 1] || "{}");
  } catch {
    payload = null;
  }
  if (result.status !== 0 || payload?.success === false) {
    throw new Error(payload?.message || output || `python exited ${result.status}`);
  }
  return payload;
};

test("悠悠 CS2 collector writes bid display price, skips StatTrak, and keeps book snapshot", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "youpin-cs2-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });

  try {
    await manager.getDb();
    await runMigrations(filename);
    const payload = runScript(filename);
    assert.equal(payload.status, "success");
    assert.equal(Number(payload.matched_count), YOUPIN_CS2_CATALOG.length);
    assert.ok(Number(payload.inserted_count) >= YOUPIN_CS2_CATALOG.length);

    const db = await manager.getDb();
    const redline = await db.get(
      `SELECT price, price_kind, source, note
         FROM price_records
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场", "2026-11-23"]
    );
    assert.ok(redline);
    assert.equal(Number(redline.price), 80.2);
    assert.equal(redline.price_kind, "bid");
    assert.equal(redline.source, YOUPIN_CS2_SOURCE_NAME);
    assert.equal(String(redline.note || ""), "");

    const book = await db.get(
      `SELECT bid_price, bid_qty, flash_min_price, flash_selling_qty, source_key
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场", "2026-11-23"]
    );
    assert.ok(book);
    assert.equal(book.source_key, YOUPIN_CS2_SOURCE_KEY);
    assert.equal(Number(book.bid_price), 80.2);
    assert.equal(Number(book.bid_qty), 45);
    assert.equal(Number(book.flash_min_price), 88.5);
    assert.equal(Number(book.flash_selling_qty), 320);

    const fever = await db.get(
      `SELECT price FROM price_records
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "Fever 武器箱", "原箱", "2026-11-23"]
    );
    assert.equal(Number(fever.price), 11.5);

    const second = runScript(filename);
    assert.equal(Number(second.inserted_count), 0);
    assert.equal(Number(second.updated_count), 0);
    assert.equal(Number(second.skipped_count), YOUPIN_CS2_CATALOG.length);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("seeds CS2 category, circulating SKUs, Youpin mappings and daily task", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "youpin-cs2-seed-"));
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

    const applied = await db.get(
      `SELECT id FROM migrations WHERE id = '20261123_002_seed_youpin_cs2'`
    );
    assert.ok(applied);

    const category = await db.get(
      `SELECT tracking_mode, is_archived FROM categories WHERE name = ?`,
      [YOUPIN_CS2_CATEGORY_NAME]
    );
    assert.ok(category);
    assert.equal(category.tracking_mode, "active");
    assert.equal(Number(category.is_archived), 0);

    const mappingTotal = await db.get(
      `SELECT COUNT(*) AS total FROM source_mappings WHERE source_key = ? AND status = 'enabled'`,
      [YOUPIN_CS2_SOURCE_KEY]
    );
    assert.equal(Number(mappingTotal.total), YOUPIN_CS2_CATALOG.length);

    const redline = await db.get(
      `SELECT external_key, object_name, variant_name, external_meta_json
         FROM source_mappings
        WHERE source_key = ? AND object_name = ?`,
      [YOUPIN_CS2_SOURCE_KEY, "AK-47 红线"]
    );
    assert.equal(redline.external_key, "AK-47 | Redline (Field-Tested)");
    assert.equal(redline.variant_name, "久经沙场");
    const meta = JSON.parse(String(redline.external_meta_json || "{}"));
    assert.equal(meta.kind, "skin");
    assert.equal(meta.market_hash_name, "AK-47 | Redline (Field-Tested)");

    const priced = await db.get(
      `SELECT COUNT(*) AS total FROM price_records WHERE category = ?`,
      [YOUPIN_CS2_CATEGORY_NAME]
    );
    assert.equal(Number(priced.total), 0);

    const task = await db.get(
      `SELECT enabled, schedule_time, task_type FROM task_center_tasks WHERE task_key = ?`,
      [YOUPIN_CS2_TASK_KEY]
    );
    assert.ok(task);
    assert.equal(Number(task.enabled), 1);
    assert.equal(task.schedule_time, "19:20");
    assert.equal(task.task_type, YOUPIN_CS2_TASK_KEY);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
