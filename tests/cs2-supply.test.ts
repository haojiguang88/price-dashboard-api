import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import {
  YOUPIN_CS2_CATALOG,
  YOUPIN_CS2_CATEGORY_NAME,
  YOUPIN_CS2_RETIRED_CATALOG
} from "../src/constants/youpinCs2Catalog";
import {
  buildCs2PitHint,
  buildCs2SupplyInfo,
  isCs2SupplyStatus,
  loadCs2SupplyMap,
  resolveCs2Supply,
  saveCs2SupplyState
} from "../src/services/cs2SupplyService";

const withDb = async (run: (db: any) => Promise<void>) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "cs2-supply-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({ filename, allowCreate: true, initialize: initializeBusinessBaseSchema });
  try {
    const db = await manager.getDb();
    await run(db);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
};

test("目录默认供给覆盖在更和退库标的", async () => {
  await withDb(async (db) => {
    const supplyMap = await loadCs2SupplyMap(db);
    assert.equal(YOUPIN_CS2_CATALOG.length, 20);
    assert.equal(YOUPIN_CS2_RETIRED_CATALOG.length, 7);
    for (const item of [...YOUPIN_CS2_CATALOG, ...YOUPIN_CS2_RETIRED_CATALOG]) {
      const resolved = resolveCs2Supply(supplyMap, item.objectName, item.variantName);
      assert.ok(resolved, `${item.objectName} 缺少默认供给`);
      assert.equal(resolved?.status, item.supplyStatus);
      assert.equal(resolved?.source_case, item.sourceCase);
      assert.equal(resolved?.is_override, false);
    }
    assert.equal(resolveCs2Supply(supplyMap, "梦魇武器箱", "原箱")?.status, "active_drop");
    assert.equal(resolveCs2Supply(supplyMap, "Fever 武器箱", "原箱")?.status, "armory_exchange");
    assert.equal(resolveCs2Supply(supplyMap, "AK-47 传承", "久经沙场")?.source_case, "Kilowatt 活跃箱");
    assert.equal(resolveCs2Supply(supplyMap, "Austin 2025 挑战组印花胶囊", "原盒")?.status, "capsule_discontinued");
    assert.equal(resolveCs2Supply(supplyMap, "格洛克 水灵", "久经沙场")?.source_case, "突围稀有箱");
  });
});

test("人工覆盖写入画像后可清空恢复目录默认", async () => {
  await withDb(async (db) => {
    await db.run("INSERT INTO categories (name) VALUES (?)", [YOUPIN_CS2_CATEGORY_NAME]);
    await saveCs2SupplyState(db, {
      object_name: "AK-47 红线",
      variant_name: "久经沙场",
      status: "active_drop",
      note: "临时改成活跃掉落",
      confirmed_at: "2026-12-30"
    });

    let supplyMap = await loadCs2SupplyMap(db);
    let resolved = resolveCs2Supply(supplyMap, "AK-47 红线", "久经沙场");
    assert.equal(resolved?.status, "active_drop");
    assert.equal(resolved?.is_override, true);
    assert.equal(resolved?.note, "临时改成活跃掉落");
    assert.equal(resolved?.source_case, "凤凰稀有箱");
    assert.equal(resolveCs2Supply(supplyMap, "AK-47 传承", "久经沙场")?.is_override, false);

    await saveCs2SupplyState(db, {
      object_name: "AK-47 红线",
      variant_name: "久经沙场",
      status: null,
      confirmed_at: "2026-12-30"
    });
    supplyMap = await loadCs2SupplyMap(db);
    resolved = resolveCs2Supply(supplyMap, "AK-47 红线", "久经沙场");
    assert.equal(resolved?.status, "rare_discontinued");
    assert.equal(resolved?.is_override, false);
    assert.equal(resolved?.note, "");
    const profile = await db.get(
      `SELECT extra_json FROM category_profiles
        WHERE category_name = ? AND object_name = ? AND variant_name = ?`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场"]
    );
    assert.equal(JSON.parse(profile.extra_json).cs2_supply_state, undefined);
  });
});

test("不同供给档位按高中低位给出等坑提示", () => {
  assert.equal(isCs2SupplyStatus("rare_discontinued"), true);
  assert.equal(isCs2SupplyStatus("unknown"), false);

  assert.equal(
    buildCs2PitHint("rare_discontinued", 80),
    "无官方补货压力，但当前在高位，不追高、等明显回撤再看"
  );
  assert.equal(
    buildCs2PitHint("capsule_discontinued", 20),
    "无官方补货压力且已到低位，结合盘口求/售比等企稳，注意买入锁 7 天"
  );
  assert.equal(
    buildCs2PitHint("rare_discontinued", 50),
    "无官方补货压力，当前中位继续耐心等黄金坑"
  );

  assert.equal(
    buildCs2PitHint("armory_exchange", 70),
    "仍在武库/活跃池持续产出，警惕传闻脉冲，不追高"
  );
  assert.equal(
    buildCs2PitHint("active_drop", 10),
    "虽处低位但仍持续增发，注意 7 天冷却，别重仓硬接"
  );
  assert.equal(
    buildCs2PitHint("active_drop", 40),
    "持续产出中，非绝版，只防脉冲、等深回撤或轮换确认"
  );

  const caseSkinHint = "所属箱子仍在活跃掉落、存量慢增；结合位置与盘口等回撤企稳，注意买入锁 7 天";
  assert.equal(buildCs2PitHint("active_case_skin", 90), caseSkinHint);
  assert.equal(buildCs2PitHint("active_case_skin", 50), caseSkinHint);
  assert.equal(buildCs2PitHint("active_case_skin", 10), caseSkinHint);

  const info = buildCs2SupplyInfo(
    { supplyStatus: "rare_discontinued", sourceCase: "凤凰稀有箱" },
    {
      status: "rare_discontinued",
      source_case: "凤凰稀有箱",
      is_override: false,
      confirmed_at: null,
      note: "",
      position_rate: 82
    }
  );
  assert.equal(info.label, "稀有/绝版");
  assert.equal(info.pit_hint, "无官方补货压力，但当前在高位，不追高、等明显回撤再看");
});
