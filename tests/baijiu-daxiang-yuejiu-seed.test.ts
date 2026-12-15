import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import {
  ELEPHANT_WINE_CATALOG,
  ELEPHANT_WINE_CATEGORY_NAME,
  ELEPHANT_WINE_SNAPSHOT_DATE,
  ELEPHANT_WINE_SOURCE_KEY,
  ELEPHANT_WINE_SOURCE_NAME
} from "../src/constants/elephantWineCatalog";
import { runMigrations } from "../src/migrations";

test("seeds 白酒 as category, brand objects, product variants, 大象悦酒 mappings and quotes", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "baijiu-yuejiu-"));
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
      `SELECT id FROM migrations WHERE id = '20261118_001_seed_baijiu_daxiang_yuejiu'`
    );
    assert.ok(applied);

    const category = await db.get(
      `SELECT id, tracking_mode, is_archived FROM categories WHERE name = ?`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.ok(category);
    assert.equal(category.tracking_mode, "observe");
    assert.equal(Number(category.is_archived), 0);

    const objectRows = await db.all(
      `SELECT o.name FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = ?`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.deepEqual(
      new Set(objectRows.map((row: { name: string }) => row.name)),
      new Set([
        "爱茅台",
        "茅台",
        "五粮液",
        "剑南春",
        "国窖",
        "汾酒",
        "习酒",
        "郎酒",
        "洋河",
        "水井坊",
        "李渡",
        "珍酒",
        "奔富",
        "年份茅台"
      ])
    );

    const variantTotal = await db.get(
      `SELECT COUNT(*) AS total
         FROM variants v
         JOIN objects o ON o.id = v.object_id
         JOIN categories c ON c.id = o.category_id
        WHERE c.name = ?`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.equal(Number(variantTotal.total), ELEPHANT_WINE_CATALOG.length + 1);
    assert.equal(ELEPHANT_WINE_CATALOG.length, 133);

    const maotai = await db.get(
      `SELECT o.id FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = ? AND o.name = '茅台'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    const maotaiVariants = await db.all(
      `SELECT name FROM variants WHERE object_id = ? ORDER BY name`,
      [maotai.id]
    );
    assert.equal(maotaiVariants.length, 14);
    assert.ok(maotaiVariants.some((row: { name: string }) => row.name === "蛇年茅台原件"));
    assert.ok(maotaiVariants.some((row: { name: string }) => row.name === "蛇年茅台单瓶"));

    const snakeBottle = await db.get(
      `SELECT price FROM price_records
        WHERE date = ? AND category = ? AND object_name = '茅台' AND variant = '蛇年茅台单瓶'`,
      [ELEPHANT_WINE_SNAPSHOT_DATE, ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.equal(Number(snakeBottle?.price), 2000);
    const snakeCase = await db.get(
      `SELECT price FROM price_records
        WHERE date = ? AND category = ? AND object_name = '茅台' AND variant = '蛇年茅台原件'`,
      [ELEPHANT_WINE_SNAPSHOT_DATE, ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.equal(snakeCase, undefined);

    const snakeMapping = await db.get(
      `SELECT variant_name FROM source_mappings WHERE source_key = ? AND external_key = '252'`,
      [ELEPHANT_WINE_SOURCE_KEY]
    );
    assert.equal(snakeMapping.variant_name, "蛇年茅台原件");

    const fenjiu = await db.get(
      `SELECT o.id FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = ? AND o.name = '汾酒'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    const fenjiuVariants = await db.all(
      `SELECT name FROM variants WHERE object_id = ? ORDER BY name`,
      [fenjiu.id]
    );
    assert.equal(fenjiuVariants.length, 9);
    assert.ok(fenjiuVariants.some((row: { name: string }) => row.name === "高度汾20原件"));

    const wuliangye = await db.get(
      `SELECT o.id FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = ? AND o.name = '五粮液'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    const wuliangyeVariants = await db.all(
      `SELECT name FROM variants WHERE object_id = ? ORDER BY name`,
      [wuliangye.id]
    );
    assert.equal(wuliangyeVariants.length, 12);
    assert.ok(wuliangyeVariants.some((row: { name: string }) => row.name === "八代原件"));

    const langjiuDup = await db.get(
      `SELECT variant_name FROM source_mappings
        WHERE source_key = ? AND external_key = '324'`,
      [ELEPHANT_WINE_SOURCE_KEY]
    );
    assert.equal(langjiuDup.variant_name, "青花郎单瓶#324");

    const mappingTotal = await db.get(
      `SELECT COUNT(*) AS total FROM source_mappings WHERE source_key = ?`,
      [ELEPHANT_WINE_SOURCE_KEY]
    );
    assert.equal(Number(mappingTotal.total), 133);

    const flying = await db.get(
      `SELECT price, source, price_kind, note
         FROM price_records
        WHERE date = ?
          AND category = ?
          AND object_name = '爱茅台'
          AND variant = 'i茅台飞天原件'`,
      [ELEPHANT_WINE_SNAPSHOT_DATE, ELEPHANT_WINE_CATEGORY_NAME]
    );
    assert.ok(flying);
    assert.equal(Number(flying.price), 10030);
    assert.equal(flying.source, ELEPHANT_WINE_SOURCE_NAME);
    assert.equal(flying.price_kind, "market_reference");
    assert.equal(String(flying.note || ""), "");

    const task = await db.get(
      `SELECT name, task_type, enabled, schedule_time, schedule_days
         FROM task_center_tasks
        WHERE task_key = 'daxiang_yuejiu_price_update'`
    );
    assert.ok(task);
    assert.equal(task.task_type, "daxiang_yuejiu_price_update");
    assert.equal(Number(task.enabled), 1);
    assert.equal(task.schedule_time, "18:20");
    assert.equal(task.schedule_days, "every_day");

    const quoteTotal = await db.get(
      `SELECT COUNT(*) AS total
         FROM price_records
        WHERE date = ? AND category = ? AND source = ?`,
      [ELEPHANT_WINE_SNAPSHOT_DATE, ELEPHANT_WINE_CATEGORY_NAME, ELEPHANT_WINE_SOURCE_NAME]
    );
    assert.equal(Number(quoteTotal.total), 133);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
