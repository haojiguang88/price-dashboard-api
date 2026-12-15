import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";

const OBSERVE_CATEGORIES = [
  "苹果手机", "游戏机", "华为", "小米", "电脑", "一加", "iQOO", "红米",
  "荣耀", "VIVO", "OPPO", "影石", "佳能", "索尼", "电脑硬件", "任天堂",
  "索尼相机", "符文战场卡牌", "白酒"
];
const ACTIVE_CATEGORIES = ["贵金属", "纪念币", "纪念钞", "泡泡玛特", "宝可梦", "CS2饰品"];

test("20261215_001 focuses six trading categories and enables Youpin CS2 task", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "focus-active-"));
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
      `SELECT id FROM migrations WHERE id = '20261215_001_focus_active_trading_categories_and_enable_cs2'`
    );
    assert.ok(applied);

    for (const name of ACTIVE_CATEGORIES) {
      const row = await db.get(
        `SELECT COALESCE(tracking_mode, 'active') AS tracking_mode FROM categories WHERE name = ?`,
        [name]
      );
      if (!row) continue;
      assert.equal(row.tracking_mode, "active", `${name} should stay active`);
    }
    const requiredActive = await db.all(
      `SELECT name FROM categories WHERE name IN (${ACTIVE_CATEGORIES.map(() => '?').join(',')})`,
      ACTIVE_CATEGORIES
    );
    assert.ok(requiredActive.some((row: { name: string }) => row.name === 'CS2饰品'));
    assert.ok(requiredActive.some((row: { name: string }) => row.name === '贵金属'));
    assert.ok(requiredActive.some((row: { name: string }) => row.name === '泡泡玛特'));

    for (const name of OBSERVE_CATEGORIES) {
      const row = await db.get(
        `SELECT COALESCE(tracking_mode, 'active') AS tracking_mode FROM categories WHERE name = ?`,
        [name]
      );
      if (!row) continue;
      assert.equal(row.tracking_mode, "observe", `${name} should be observe`);
    }

    const task = await db.get(
      `SELECT enabled FROM task_center_tasks WHERE task_key = 'youpin_cs2_price_update'`
    );
    assert.ok(task);
    assert.equal(Number(task.enabled), 1);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
