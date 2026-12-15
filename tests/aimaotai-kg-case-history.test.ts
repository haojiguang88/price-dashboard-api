import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { ELEPHANT_WINE_CATEGORY_NAME } from "../src/constants/elephantWineCatalog";
import { runMigrations } from "../src/migrations";

const MIGRATION_ID = "20261121_001_scale_aimaotai_kg_case_history";

test("公斤茅台原件 bottle-era quotes scale to 6-bottle case prices", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "aimaotai-kg-case-"));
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

    await db.run(
      `INSERT INTO price_records
         (date, category, object_name, variant, price, source, price_kind, created_at, updated_at)
       VALUES
         ('2026-04-07', ?, '爱茅台', '公斤茅台原件', 3150, '大象悦酒', 'market_reference', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('2026-04-08', ?, '爱茅台', '公斤茅台原件', 18600, '大象悦酒', 'market_reference', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
         ('2026-04-07', ?, '爱茅台', '公斤茅台单瓶', 2980, '大象悦酒', 'market_reference', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [ELEPHANT_WINE_CATEGORY_NAME, ELEPHANT_WINE_CATEGORY_NAME, ELEPHANT_WINE_CATEGORY_NAME]
    );

    await db.run(`DELETE FROM migrations WHERE id = ?`, [MIGRATION_ID]);
    await runMigrations(filename);

    const bottleEra = await db.get(
      `SELECT price FROM price_records
        WHERE date = '2026-04-07' AND category = ? AND object_name = '爱茅台' AND variant = '公斤茅台原件'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    const alreadyCase = await db.get(
      `SELECT price FROM price_records
        WHERE date = '2026-04-08' AND category = ? AND object_name = '爱茅台' AND variant = '公斤茅台原件'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );
    const bottle = await db.get(
      `SELECT price FROM price_records
        WHERE date = '2026-04-07' AND category = ? AND object_name = '爱茅台' AND variant = '公斤茅台单瓶'`,
      [ELEPHANT_WINE_CATEGORY_NAME]
    );

    assert.equal(Number(bottleEra.price), 18900);
    assert.equal(Number(alreadyCase.price), 18600);
    assert.equal(Number(bottle.price), 2980);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
