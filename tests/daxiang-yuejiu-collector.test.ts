import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";

const FIXTURE = path.join(process.cwd(), "tests/fixtures/daxiang-yuejiu-index.json");
const HISTORY_FIXTURE = path.join(process.cwd(), "tests/fixtures/daxiang-yuejiu-index-2026-11-17.json");
const SCRIPT = path.join(process.cwd(), "scripts/business/daxiang_yuejiu.py");
const PYTHON_BIN = [
  process.env.TASK_CENTER_PYTHON,
  path.join(process.cwd(), ".venv/bin/python"),
  "python3"
].find((value) => value && (value === "python3" || existsSync(value))) || "python3";

const runScript = (dbPath: string, extra: string[] = [], fixture = FIXTURE) => {
  const result = spawnSync(
    PYTHON_BIN,
    [SCRIPT, "--db", dbPath, "--fixture", fixture, ...extra],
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

test("大象悦酒 collector updates quotes, creates new objects, and writes empty notes", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "daxiang-yuejiu-"));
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
    assert.equal(payload.price_date, "2026-11-18");
    assert.ok(Number(payload.inserted_count) + Number(payload.updated_count) >= 1);
    assert.equal(Number(payload.created_objects), 1);

    const db = await manager.getDb();
    const snake = await db.get(
      `SELECT price, note, source
         FROM price_records
        WHERE category = '白酒' AND object_name = '茅台' AND variant = '蛇年茅台原件'
        ORDER BY id DESC LIMIT 1`
    );
    assert.equal(Number(snake.price), 2100);
    assert.equal(String(snake.note || ""), "");
    assert.equal(snake.source, "大象悦酒");

    const created = await db.get(
      `SELECT o.name AS object_name, v.name AS variant_name
         FROM variants v
         JOIN objects o ON o.id = v.object_id
         JOIN categories c ON c.id = o.category_id
        WHERE c.name = '白酒' AND o.name = '测试新厂'`
    );
    assert.ok(created);
    assert.equal(created.variant_name, "新厂样酒原件");

    const mapping = await db.get(
      `SELECT object_name, variant_name FROM source_mappings
        WHERE source_key = 'daxiang_yuejiu' AND external_key = '9999'`
    );
    assert.equal(mapping.object_name, "测试新厂");

    const second = runScript(filename);
    assert.equal(Number(second.inserted_count), 0);
    assert.equal(Number(second.updated_count), 0);

    const history = runScript(filename, ["--snapshot-id", "1106"], HISTORY_FIXTURE);
    assert.equal(history.price_date, "2026-11-17");
    assert.equal(history.snapshot_id, "1106");
    assert.ok(Number(history.inserted_count) >= 1);

    const snakeHistory = await db.get(
      `SELECT price, note, date
         FROM price_records
        WHERE category = '白酒' AND object_name = '茅台' AND variant = '蛇年茅台原件' AND date = '2026-11-17'
        ORDER BY id DESC LIMIT 1`
    );
    assert.equal(Number(snakeHistory.price), 2000);
    assert.equal(String(snakeHistory.note || ""), "");

    const snakeToday = await db.get(
      `SELECT price, date
         FROM price_records
        WHERE category = '白酒' AND object_name = '茅台' AND variant = '蛇年茅台原件' AND date = '2026-11-18'
        ORDER BY id DESC LIMIT 1`
    );
    assert.equal(Number(snakeToday.price), 2100);

    const placeholder = await db.get(
      `SELECT id FROM price_records
        WHERE category = '白酒' AND variant = '公斤茅台单瓶' AND date = '2026-11-17'`
    );
    assert.equal(placeholder, undefined);
    assert.equal(Number(history.filtered_count), 1);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
