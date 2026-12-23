import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import {
  YOUPIN_CS2_CATALOG,
  YOUPIN_CS2_CATEGORY_NAME,
  YOUPIN_CS2_RETIRED_CATALOG,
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

const runScript = (
  dbPath: string,
  extra: string[] = [],
  options: { fixture?: string; date?: string } = {}
) => {
  const result = spawnSync(
    PYTHON_BIN,
    [
      SCRIPT,
      "--db",
      dbPath,
      "--fixture",
      options.fixture || FIXTURE,
      "--date",
      options.date || "2026-11-23",
      ...extra
    ],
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

    const inheritance = await db.get(
      `SELECT price, price_kind
         FROM price_records
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 传承", "久经沙场", "2026-11-23"]
    );
    assert.ok(inheritance);
    assert.equal(Number(inheritance.price), 165);
    assert.equal(inheritance.price_kind, "bid");

    const inheritanceBook = await db.get(
      `SELECT bid_price, bid_qty, flash_min_price, display_price, price_kind
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 传承", "久经沙场", "2026-11-23"]
    );
    assert.ok(inheritanceBook);
    assert.equal(Number(inheritanceBook.bid_price), 165);
    assert.equal(Number(inheritanceBook.bid_qty), 8);
    assert.equal(Number(inheritanceBook.flash_min_price), 180);
    assert.equal(Number(inheritanceBook.display_price), 165);

    const asiimov = await db.get(
      `SELECT price, price_kind
         FROM price_records
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AWP 二西莫夫", "久经沙场", "2026-11-23"]
    );
    assert.ok(asiimov);
    assert.equal(Number(asiimov.price), 139.99);
    assert.equal(asiimov.price_kind, "flash_min");

    const asiimovBook = await db.get(
      `SELECT bid_price, bid_qty, flash_min_price, display_price, price_kind
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AWP 二西莫夫", "久经沙场", "2026-11-23"]
    );
    assert.ok(asiimovBook);
    assert.equal(asiimovBook.bid_price, null);
    assert.equal(asiimovBook.bid_qty, null);
    assert.equal(Number(asiimovBook.flash_min_price), 139.99);
    assert.equal(Number(asiimovBook.display_price), 139.99);
    assert.equal(asiimovBook.price_kind, "flash_min");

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
    const upgraded = await db.get(
      `SELECT id FROM migrations WHERE id = '20261207_001_upgrade_youpin_cs2_standard_catalog'`
    );
    assert.ok(upgraded);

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
    assert.equal(String(meta.template_id), "1414");

    const filled = await db.get(
      `SELECT id FROM migrations WHERE id = '20261214_001_fill_youpin_cs2_template_ids'`
    );
    assert.ok(filled);
    const templateRows = await db.all(
      `SELECT object_name, json_extract(external_meta_json, '$.template_id') AS template_id
         FROM source_mappings
        WHERE source_key = ? AND status = 'enabled'`,
      [YOUPIN_CS2_SOURCE_KEY]
    );
    assert.equal(templateRows.length, YOUPIN_CS2_CATALOG.length);
    for (const item of YOUPIN_CS2_CATALOG) {
      const row = templateRows.find((entry: { object_name: string }) => entry.object_name === item.objectName);
      assert.ok(row, `missing mapping for ${item.objectName}`);
      assert.equal(String(row.template_id), String(item.templateId));
    }
    const bayonet = await db.get(
      `SELECT json_extract(external_meta_json, '$.template_id') AS template_id,
              json_extract(external_meta_json, '$.query') AS query,
              last_error
         FROM source_mappings
        WHERE source_key = ? AND object_name = ?`,
      [YOUPIN_CS2_SOURCE_KEY, "刺刀"]
    );
    assert.equal(String(bayonet.template_id), "44488");
    assert.equal(String(bayonet.query), "刺刀");
    assert.equal(bayonet.last_error, null);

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
    assert.equal(task.schedule_time, "09:10");
    assert.equal(task.task_type, YOUPIN_CS2_TASK_KEY);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("upgrade migration disables retired CS2 SKUs and scrubs inverted bid snapshots", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "youpin-cs2-upgrade-"));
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
    const category = await db.get(
      `SELECT id FROM categories WHERE name = ?`,
      [YOUPIN_CS2_CATEGORY_NAME]
    );
    assert.ok(category);

    for (const item of YOUPIN_CS2_RETIRED_CATALOG) {
      await db.run(
        `INSERT INTO objects (category_id, name, created_at, updated_at)
         VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [category.id, item.objectName]
      );
      const object = await db.get(
        `SELECT id FROM objects WHERE category_id = ? AND name = ?`,
        [category.id, item.objectName]
      );
      await db.run(
        `INSERT INTO variants (object_id, name, created_at, updated_at)
         VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [object.id, item.variantName]
      );
      const variant = await db.get(
        `SELECT id FROM variants WHERE object_id = ? AND name = ?`,
        [object.id, item.variantName]
      );
      await db.run(
        `INSERT INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enabled', 'legacy circulating sku')`,
        [
          YOUPIN_CS2_SOURCE_KEY,
          YOUPIN_CS2_SOURCE_NAME,
          item.marketHashName,
          item.marketHashName,
          JSON.stringify({ kind: item.kind, market_hash_name: item.marketHashName }),
          category.id,
          object.id,
          variant.id,
          YOUPIN_CS2_CATEGORY_NAME,
          item.objectName,
          item.variantName
        ]
      );
    }

    await db.run(
      `INSERT INTO market_book_snapshots
         (category, object_name, variant, date, source_key,
          flash_min_price, flash_selling_qty, bid_qty, bid_price,
          display_price, price_kind, captured_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        YOUPIN_CS2_CATEGORY_NAME,
        "AK-47 红线",
        "久经沙场",
        "2026-11-20",
        YOUPIN_CS2_SOURCE_KEY,
        139.99,
        40,
        12,
        295,
        295,
        "bid"
      ]
    );
    const dirty = await db.get(
      `SELECT id FROM market_book_snapshots
        WHERE source_key = ? AND object_name = ? AND date = ?`,
      [YOUPIN_CS2_SOURCE_KEY, "AK-47 红线", "2026-11-20"]
    );
    await db.run(
      `INSERT INTO market_book_levels (snapshot_id, side, price, qty)
       VALUES (?, 'bid', 295, 12)`,
      [dirty.id]
    );
    await db.run(
      `INSERT INTO market_book_levels (snapshot_id, side, price, qty)
       VALUES (?, 'bid', 80, 4)`,
      [dirty.id]
    );

    await db.run(
      `DELETE FROM migrations WHERE id = '20261207_001_upgrade_youpin_cs2_standard_catalog'`
    );
    await runMigrations(filename);

    const enabled = await db.get(
      `SELECT COUNT(*) AS total FROM source_mappings WHERE source_key = ? AND status = 'enabled'`,
      [YOUPIN_CS2_SOURCE_KEY]
    );
    assert.equal(Number(enabled.total), YOUPIN_CS2_CATALOG.length);

    for (const item of YOUPIN_CS2_RETIRED_CATALOG) {
      const mapping = await db.get(
        `SELECT status, note FROM source_mappings WHERE source_key = ? AND external_key = ?`,
        [YOUPIN_CS2_SOURCE_KEY, item.marketHashName]
      );
      assert.equal(mapping.status, "disabled");
      assert.match(String(mapping.note || ""), /标准通货池/);
      const object = await db.get(
        `SELECT is_archived FROM objects WHERE category_id = ? AND name = ?`,
        [category.id, item.objectName]
      );
      assert.equal(Number(object.is_archived), 1);
      const variant = await db.get(
        `SELECT v.is_archived AS is_archived
           FROM variants v
           JOIN objects o ON o.id = v.object_id
          WHERE o.category_id = ? AND o.name = ? AND v.name = ?`,
        [category.id, item.objectName, item.variantName]
      );
      assert.equal(Number(variant.is_archived), 1);
    }

    const cleaned = await db.get(
      `SELECT bid_price, bid_qty, display_price, price_kind, flash_min_price
         FROM market_book_snapshots
        WHERE source_key = ? AND object_name = ? AND date = ?`,
      [YOUPIN_CS2_SOURCE_KEY, "AK-47 红线", "2026-11-20"]
    );
    assert.equal(cleaned.bid_price, null);
    assert.equal(cleaned.bid_qty, null);
    assert.equal(Number(cleaned.flash_min_price), 139.99);
    assert.equal(Number(cleaned.display_price), 139.99);
    assert.equal(cleaned.price_kind, "flash_min");

    const remainingLevels = await db.get(
      `SELECT COUNT(*) AS total
         FROM market_book_levels
        WHERE snapshot_id = ? AND side = 'bid'`,
      [dirty.id]
    );
    assert.equal(Number(remainingLevels.total), 0);

    await db.run(
      `INSERT INTO market_book_snapshots
         (category, object_name, variant, date, source_key,
          flash_min_price, flash_selling_qty, bid_qty, bid_price,
          display_price, price_kind, captured_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        YOUPIN_CS2_CATEGORY_NAME,
        "AK-47 红线",
        "久经沙场",
        "2026-11-21",
        YOUPIN_CS2_SOURCE_KEY,
        139.99,
        40,
        4,
        null,
        139.99,
        "flash_min"
      ]
    );
    const orphan = await db.get(
      `SELECT id FROM market_book_snapshots
        WHERE source_key = ? AND object_name = ? AND date = ?`,
      [YOUPIN_CS2_SOURCE_KEY, "AK-47 红线", "2026-11-21"]
    );
    await db.run(
      `INSERT INTO market_book_levels (snapshot_id, side, price, qty)
       VALUES (?, 'bid', 80, 4)`,
      [orphan.id]
    );
    await db.run(
      `DELETE FROM migrations WHERE id = '20261207_002_cleanup_youpin_cs2_orphan_bid_levels'`
    );
    await runMigrations(filename);
    const orphanLevels = await db.get(
      `SELECT COUNT(*) AS total
         FROM market_book_levels
        WHERE snapshot_id = ? AND side = 'bid'`,
      [orphan.id]
    );
    assert.equal(Number(orphanLevels.total), 0);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("悠悠 CS2 单页超过 8 条普通求购时 bid_qty 不被截断", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "youpin-cs2-qty-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });

  try {
    await manager.getDb();
    await runMigrations(filename);
    runScript(filename);
    const db = await manager.getDb();
    const book = await db.get(
      `SELECT bid_price, bid_qty, flash_min_price
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "Fever 武器箱", "原箱", "2026-11-23"]
    );
    assert.ok(book);
    assert.equal(Number(book.bid_price), 11.5);
    assert.equal(Number(book.bid_qty), 45);
    assert.notEqual(Number(book.bid_qty), 24);
    const snapshot = await db.get(
      `SELECT id FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "Fever 武器箱", "原箱", "2026-11-23"]
    );
    const levels = await db.get(
      `SELECT COUNT(*) AS total FROM market_book_levels WHERE snapshot_id = ? AND side = 'bid'`,
      [snapshot.id]
    );
    assert.equal(Number(levels.total), 8);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("悠悠 CS2 同日全专收时保留已采求购价，旧求购价高于在售底才清空", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "youpin-cs2-replace-"));
  const filename = path.join(directory, "business.db");
  const fixturePath = path.join(directory, "fixture.json");
  const manager = new DatabaseManager({
    filename,
    allowCreate: true,
    initialize: initializeBusinessBaseSchema
  });

  try {
    await manager.getDb();
    await runMigrations(filename);
    const fixture = JSON.parse(await readFile(FIXTURE, "utf8"));
    fixture.purchases["407"] = {
      Code: 0,
      Msg: "success",
      Data: {
        MaxPrice: 120,
        total: 6,
        purchaseOrderResponseList: [
          {
            purchaseNo: "asiimov-normal-1",
            purchasePrice: 120,
            surplusQuantity: 6,
            abradeText: "不限",
            typeId: -1
          }
        ]
      }
    };
    await writeFile(fixturePath, JSON.stringify(fixture), "utf8");
    runScript(filename, [], { fixture: fixturePath });

    const db = await manager.getDb();
    const first = await db.get(
      `SELECT id, bid_price, bid_qty
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AWP 二西莫夫", "久经沙场", "2026-11-23"]
    );
    assert.ok(first);
    assert.equal(Number(first.bid_price), 120);
    assert.equal(Number(first.bid_qty), 6);
    const firstLevels = await db.get(
      `SELECT COUNT(*) AS total FROM market_book_levels WHERE snapshot_id = ? AND side = 'bid'`,
      [first.id]
    );
    assert.equal(Number(firstLevels.total), 1);

    const priceSql = `SELECT price, price_kind FROM price_records
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`;
    const priceParams = [YOUPIN_CS2_CATEGORY_NAME, "AWP 二西莫夫", "久经沙场", "2026-11-23"];
    const keptRun = runScript(filename, [], { fixture: FIXTURE });
    assert.equal(Number(keptRun.kept_bid_count), 1);
    assert.match(keptRun.message, /保留当天求购价 1 个/);
    const keptPrice = await db.get(priceSql, priceParams);
    assert.equal(Number(keptPrice.price), 120);
    assert.equal(keptPrice.price_kind, "bid");
    const keptBook = await db.get("SELECT bid_price, bid_qty FROM market_book_snapshots WHERE id = ?", [first.id]);
    assert.equal(Number(keptBook.bid_price), 120);
    assert.equal(Number(keptBook.bid_qty), 6);

    await db.run(
      `UPDATE price_records SET price = 295
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      priceParams
    );
    const clearedRun = runScript(filename, [], { fixture: FIXTURE });
    assert.equal(Number(clearedRun.kept_bid_count), 0);
    const clearedPrice = await db.get(priceSql, priceParams);
    assert.equal(Number(clearedPrice.price), 139.99);
    assert.equal(clearedPrice.price_kind, "flash_min");
    const cleared = await db.get(
      `SELECT id, bid_price, bid_qty, flash_min_price, display_price, price_kind
         FROM market_book_snapshots
        WHERE category = ? AND object_name = ? AND variant = ? AND date = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AWP 二西莫夫", "久经沙场", "2026-11-23"]
    );
    assert.ok(cleared);
    assert.equal(cleared.bid_price, null);
    assert.equal(cleared.bid_qty, null);
    assert.equal(Number(cleared.flash_min_price), 139.99);
    assert.equal(Number(cleared.display_price), 139.99);
    assert.equal(cleared.price_kind, "flash_min");
    const leftover = await db.get(
      `SELECT COUNT(*) AS total FROM market_book_levels WHERE snapshot_id = ? AND side = 'bid'`,
      [cleared.id]
    );
    assert.equal(Number(leftover.total), 0);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("悠悠 CS2 quote_by_template_id 校验 Data.templateInfo 的 commodityHashName", () => {
  const result = spawnSync(
    PYTHON_BIN,
    [
      "-c",
      `
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts/business").resolve()))
from youpin_cs2 import YoupinClient, collection_auth_failed, extract_template_info, jwt_exp_unix, template_info_matches_target
assert jwt_exp_unix("not-a-jwt") is None
assert collection_auth_failed(["a"], [{"external_key": "a"}] * 15, []) is not None
assert collection_auth_failed(["a"] * 15, [{"external_key": "a"}] * 15, []) is None

detail = {
    "Code": 0,
    "Data": {
        "templateInfo": {
            "id": 1414,
            "commodityName": "AK-47 | 红线 (久经沙场)",
            "commodityHashName": "AK-47 | Redline (Field-Tested)",
        },
        "filters": [],
    },
}
info = extract_template_info(detail)
assert info is not None
assert info["commodityHashName"] == "AK-47 | Redline (Field-Tested)"
assert extract_template_info({"Code": 0, "Data": {"filters": []}}) is None
assert template_info_matches_target(info, {"market_hash_name": "AK-47 | Redline (Field-Tested)"})
assert template_info_matches_target(info, {"market_hash_name": "ak-47 | redline (field-tested)"})
assert not template_info_matches_target(info, {"market_hash_name": "AK-47 | Asiimov (Field-Tested)"})
assert not template_info_matches_target(
    {"commodityName": "StatTrak™ AK-47 | 红线 (久经沙场)", "commodityHashName": "StatTrak™ AK-47 | Redline (Field-Tested)"},
    {"market_hash_name": "StatTrak™ AK-47 | Redline (Field-Tested)"},
)

onsale = {
    "Code": 0,
    "TotalCount": 320,
    "Data": [{"price": 88.5, "commodityName": "AK-47 | 红线 (久经沙场)"}],
}
client = YoupinClient(fixture={"template_details": {"1414": detail}, "onsale": {"1414": onsale}})
matched = client.quote_by_template_id({"template_id": "1414", "market_hash_name": "AK-47 | Redline (Field-Tested)"})
assert matched is not None
assert matched["hash_name"] == "AK-47 | Redline (Field-Tested)"
assert matched["name"] == "AK-47 | Redline (Field-Tested)"
assert "AK-47 | 红线 (久经沙场)" in matched["names"]
assert client.quote_by_template_id({"template_id": "1414", "market_hash_name": "AK-47 | Asiimov (Field-Tested)"}) is None
print(json.dumps({"ok": True}))
`
    ],
    { encoding: "utf8", cwd: process.cwd() }
  );
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  if (result.status !== 0) {
    throw new Error(output || `python exited ${result.status}`);
  }
  assert.match(output, /"ok": true/);
});

test("悠悠 CS2 旧低版本环境变量被忽略并回退默认 App 头", () => {
  const result = spawnSync(
    PYTHON_BIN,
    [
      "-c",
      `
import json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts/business").resolve()))
os.environ["YOUPIN_APP_VERSION"] = "5.26.0"
os.environ["YOUPIN_DEVICE_ID"] = "legacy-web-device"
os.environ["YOUPIN_UK"] = "legacy-web-uk"
os.environ["YOUPIN_DEVICE_UK"] = "legacy-web-device-uk"
from youpin_cs2 import APP_DEVICE_ID, APP_DEVICE_UK, APP_UK, resolve_app_version, youpin_headers
assert resolve_app_version() == "5.52.3"
headers = youpin_headers()
assert headers["App-Version"] == "5.52.3"
assert headers["DeviceId"] == APP_DEVICE_ID
assert headers["uk"] == APP_UK
assert headers["deviceUk"] == APP_DEVICE_UK
assert "5.26.0" not in headers["User-Agent"]
print(json.dumps({"ok": True}))
`
    ],
    { encoding: "utf8", cwd: process.cwd() }
  );
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  if (result.status !== 0) {
    throw new Error(output || `python exited ${result.status}`);
  }
  assert.match(output, /"ok": true/);
});

test("悠悠 CS2 连续 3 次 85100 且零命中时快速熔断", () => {
  const result = spawnSync(
    PYTHON_BIN,
    [
      "-c",
      `
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts/business").resolve()))
from youpin_cs2 import RATE_LIMIT_ABORT_MESSAGE, YoupinClient, YoupinError, collect_records

class AlwaysRateLimited(YoupinClient):
    def __init__(self):
        super().__init__(fixture={"templates": {"Code": 0, "Data": []}}, interval_sec=0)
        self.calls = 0
    def resolve_quote(self, target):
        self.calls += 1
        raise YoupinError("悠悠接口限流（85100），退避重试后仍失败，请加大 --interval 或稍后重跑。")

client = AlwaysRateLimited()
targets = [
    {"external_key": f"sku-{index}", "object": f"SKU {index}", "variant": "", "market_hash_name": f"SKU {index}", "template_id": str(index)}
    for index in range(1, 6)
]
try:
    collect_records(client, targets, "CS2饰品", "悠悠有品", "2026-12-23", False, "/tmp/youpin-circuit-unused.db", False)
except YoupinError as exc:
    assert str(exc) == RATE_LIMIT_ABORT_MESSAGE
else:
    raise AssertionError("expected circuit breaker")
assert client.calls == 3
print(json.dumps({"ok": True, "calls": client.calls}))
`
    ],
    { encoding: "utf8", cwd: process.cwd() }
  );
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  if (result.status !== 0) {
    throw new Error(output || `python exited ${result.status}`);
  }
  assert.match(output, /"ok": true/);
});

// 用假网络和假时钟跑真实的重试、翻页和熔断逻辑。
const FAKE_NETWORK_PRELUDE = `
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts/business").resolve()))
import youpin_cs2 as y

clock = {"now": 1.0}
y.time.sleep = lambda seconds: clock.__setitem__("now", clock["now"] + seconds)
y.time.monotonic = lambda: clock["now"]
LIMITED = {"code": 85100, "msg": "系统繁忙"}
targets = [
    {"external_key": f"sku-{i}", "object": f"SKU {i}", "variant": "", "market_hash_name": f"SKU {i}", "template_id": str(i)}
    for i in range(1, 21)
]

def detail(body):
    return {"code": 0, "data": {"templateInfo": {
        "Id": body["templateId"], "commodityHashName": f"SKU {body['templateId']}", "MinPrice": 100, "OnSaleCount": 5}}}

def order(no, price, abrade="不限"):
    return {"purchaseNo": no, "purchasePrice": price, "surplusQuantity": 2, "abradeText": abrade}

def purchase(orders, total=None):
    return {"code": 0, "data": {"purchaseOrderResponseList": orders, "total": total}}

def full_page(body):
    return purchase([order(f"{body['templateId']}-{i}", 90 - i) for i in range(5)], 10)

def collect(respond, count=20):
    clock["now"] = 1.0
    y.post_json_once = lambda url, body, timeout=25: respond(url, body)
    result = y.collect_records(
        y.YoupinClient(interval_sec=4), targets[:count], "CS2饰品", "悠悠有品", "2026-12-23", False, "/tmp/youpin-unused.db", False
    )
    return result, (clock["now"] - 1.0) / 60
`;

const runFakeNetwork = (body: string) => {
  const result = spawnSync(PYTHON_BIN, ["-c", `${FAKE_NETWORK_PRELUDE}\n${body}\nprint(json.dumps({"ok": True}))`], {
    encoding: "utf8",
    cwd: process.cwd()
  });
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  assert.equal(result.status, 0, output);
  assert.match(output, /"ok": true/);
};

test("悠悠 CS2 已有命中后连续 3 次 85100 也停止，并保留已采价格", () => {
  runFakeNetwork(`
def respond(url, body):
    if body["templateId"] != 1:
        return LIMITED
    return detail(body) if url == y.APP_DETAIL_URL else full_page(body)

(records, _seen, matched, missing, errors, stats), minutes = collect(respond)
assert matched == ["sku-1"], matched
assert records[0]["price"] == 90
assert [item["external_key"] for item in errors] == ["sku-2", "sku-3", "sku-4"], errors
assert stats["unattempted"] == 16, stats
assert len(missing) == 19
assert missing["sku-20"] == y.RATE_LIMIT_UNATTEMPTED_MESSAGE
assert minutes < 10, minutes
`);
});

test("悠悠 CS2 单个 SKU 读超时或断连只跳过自己", () => {
  runFakeNetwork(`
import socket
from http.client import IncompleteRead, RemoteDisconnected

class BrokenResponse:
    def __init__(self, error): self.error = error
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def read(self): raise self.error

original_once = y.post_json_once
failures = {2: socket.timeout("The read operation timed out"), 3: IncompleteRead(b""), 4: ConnectionResetError("reset"), 5: RemoteDisconnected("closed")}

def respond(url, body):
    error = failures.get(body["templateId"])
    if error is not None:
        y.urlopen = lambda *args, **kwargs: BrokenResponse(error)
        return original_once(url, body)
    return detail(body) if url == y.APP_DETAIL_URL else full_page(body)

(_records, _seen, matched, missing, errors, stats), _minutes = collect(respond)
assert len(matched) == 16, matched
assert sorted(missing) == ["sku-2", "sku-3", "sku-4", "sku-5"], missing
assert all("网络失败" in item["message"] for item in errors), errors
assert stats["unattempted"] == 0
`);
});

test("悠悠 CS2 App 看到普通求购时只请求一次求购接口", () => {
  runFakeNetwork(`
calls = []
def respond(url, body):
    if url == y.APP_DETAIL_URL:
        return detail(body)
    calls.append((url, body["pageIndex"]))
    return purchase([order("b", 95, "0.15-0.18"), order("a", 90)])

(records, _seen, _matched, _missing, errors, _stats), _minutes = collect(respond, count=1)
assert not errors and records[0]["price"] == 90 and records[0]["price_kind"] == "bid"
assert calls == [(y.APP_PURCHASE_URL, 1)], calls
`);
});

test("悠悠 CS2 App 缓存残缺或要求登录时改用 PC 求购", () => {
  runFakeNetwork(`
def respond(url, body):
    if url == y.APP_DETAIL_URL:
        return detail(body)
    if url == y.PC_PURCHASE_URL:
        return purchase([order("special", 95, "0.15-0.18"), order("normal", 91)], 68)
    if body["templateId"] == 1:
        page = purchase([order("special", 95, "0.15-0.18")])
        page["data"]["hasNext"] = True
        return page
    return {"code": 84101, "msg": "登录悠悠有品，解锁更多功能"}

(records, _seen, matched, _missing, errors, _stats), minutes = collect(respond, count=2)
assert matched == ["sku-1", "sku-2"] and not errors, errors
assert all(item["price"] == 91 and item["price_kind"] == "bid" for item in records), records
assert records[0]["book"]["bid_qty_total"] == 2
assert minutes < 1, minutes
`);
});

test("悠悠 CS2 求购没看全时不记价，看全了才用在售价", () => {
  runFakeNetwork(`
def respond(url, body):
    if url == y.APP_DETAIL_URL:
        return detail(body)
    page = purchase([order("special", 95, "0.15-0.18")])
    page["data"]["hasNext"] = url == y.APP_PURCHASE_URL
    if url == y.PC_PURCHASE_URL:
        page["data"]["total"] = 68 if body["templateId"] == 1 else 1
    return page

(records, _seen, matched, missing, errors, stats), _minutes = collect(respond, count=2)
assert matched == ["sku-2"], matched
assert records[0]["price"] == 100 and records[0]["price_kind"] == "flash_min"
assert missing == {"sku-1": y.PURCHASE_INCOMPLETE_MESSAGE}, missing
assert not errors and stats["incomplete"] == 1
`);
});

test("悠悠 CS2 App 和 PC 求购都要求登录时报错，不用在售价", () => {
  runFakeNetwork(`
def respond(url, body):
    return detail(body) if url == y.APP_DETAIL_URL else {"code": 84101, "msg": "登录悠悠有品，解锁更多功能"}

(records, _seen, _matched, missing, errors, _stats), _minutes = collect(respond, count=1)
assert not records and len(errors) == 1
assert "登录" in missing["sku-1"], missing
`);
});
