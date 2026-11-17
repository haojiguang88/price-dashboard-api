import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";

const xiaoyeVariants = [
  "Hirono x Kodak咔哒",
  "Hirono×柯达联名吊卡",
  "人偶熊猫",
  "企鹅救生员",
  "孙燕姿就在日落之后",
  "暂泊",
  "钢琴师"
];

const zsigaMiniVariants = [
  "保留的期待",
  "很困的枕头",
  "忙碌的脑袋",
  "放大的可爱",
  "雨后的天空"
];

const expected = [
  {
    objectName: "小野系列",
    variantName: "人偶熊猫",
    spuId: "783543127687332752",
    originalPrice: 199,
    note: /不要误接 Molly 熊猫/
  },
  {
    objectName: "小野系列",
    variantName: "钢琴师",
    spuId: "863768861537766040",
    originalPrice: 299,
    note: /不要误接米卷夜曲/
  },
  {
    objectName: "小野系列",
    variantName: "Hirono×柯达联名吊卡",
    spuId: "989934114268289128",
    originalPrice: 199,
    note: /不要误接 Hirono x Kodak咔哒/
  },
  {
    objectName: "小野系列",
    variantName: "Hirono x Kodak咔哒",
    spuId: "1057027099774186587",
    originalPrice: 199,
    note: /不要误接 Hirono×柯达联名吊卡毛绒/
  },
  {
    objectName: "小野系列",
    variantName: "企鹅救生员",
    spuId: "1032649333553497791",
    originalPrice: 199,
    note: /不要误接 Peach Riot/
  },
  {
    objectName: "小野系列",
    variantName: "孙燕姿就在日落之后",
    spuId: "920961614566421393",
    originalPrice: 299,
    note: /不要误接孙燕姿坏天气大娃/
  },
  {
    objectName: "小野系列",
    variantName: "暂泊",
    spuId: "1054479787956939934",
    originalPrice: 199,
    note: /不要误接暂泊-香囊挂件/
  },
  {
    objectName: "Zsiga",
    variantName: "放大的可爱",
    spuId: "1046001743705439447",
    originalPrice: 89,
    note: /不要误接冰箱贴/
  },
  {
    objectName: "Zsiga",
    variantName: "忙碌的脑袋",
    spuId: "1046001330314852854",
    originalPrice: 89,
    note: /不要误接冰箱贴/
  },
  {
    objectName: "Zsiga",
    variantName: "保留的期待",
    spuId: "1046001347494727741",
    originalPrice: 89,
    note: /不要误接冰箱贴/
  },
  {
    objectName: "Zsiga",
    variantName: "雨后的天空",
    spuId: "1046001755516567810",
    originalPrice: 89,
    note: /不要误接冰箱贴/
  },
  {
    objectName: "Zsiga",
    variantName: "很困的枕头",
    spuId: "1046001339978507924",
    originalPrice: 89,
    note: /不要误接冰箱贴/
  }
];

const excludedSpuIds = [
  "917844147988091344",
  "1045997865349961307"
];

test("seeds 小野系列 and Zsiga 人生秀场 MINI可动人偶 with Qiandao mappings and official prices", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "hirono-zsiga-mini-"));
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
      `SELECT id FROM migrations WHERE id = '20261117_001_seed_hirono_xiaoye_and_zsiga_life_show_mini'`
    );
    assert.ok(applied);

    const xiaoye = await db.get(
      `SELECT o.id FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = '泡泡玛特' AND o.name = '小野系列' AND COALESCE(o.is_archived, 0) = 0`
    );
    assert.ok(xiaoye);
    const xiaoyeNames = (
      await db.all(
        `SELECT name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0 ORDER BY name`,
        [xiaoye.id]
      )
    ).map((row: { name: string }) => row.name);
    assert.deepEqual(xiaoyeNames, xiaoyeVariants);

    const zsiga = await db.get(
      `SELECT o.id FROM objects o
       JOIN categories c ON c.id = o.category_id
       WHERE c.name = '泡泡玛特' AND o.name = 'Zsiga' AND COALESCE(o.is_archived, 0) = 0`
    );
    assert.ok(zsiga);
    const zsigaNames = (
      await db.all(
        `SELECT name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0 ORDER BY name`,
        [zsiga.id]
      )
    ).map((row: { name: string }) => row.name);
    for (const name of zsigaMiniVariants) {
      assert.ok(zsigaNames.includes(name), `missing Zsiga variant ${name}`);
    }

    for (const item of expected) {
      const mapping = await db.get(
        `SELECT object_name, variant_name, external_key, status, note
         FROM source_mappings
         WHERE source_key = 'qiandao_popmart' AND variant_name = ? AND object_name = ?`,
        [item.variantName, item.objectName]
      );
      assert.ok(mapping, `missing mapping ${item.objectName}/${item.variantName}`);
      assert.equal(mapping.external_key, item.spuId);
      assert.equal(mapping.status, "enabled");
      assert.match(String(mapping.note), item.note);

      const original = await db.get(
        `SELECT original_price, source
         FROM original_price_records
         WHERE category_name = '泡泡玛特'
           AND object_name = ?
           AND variant_name = ?
           AND COALESCE(is_deleted, 0) = 0`,
        [item.objectName, item.variantName]
      );
      assert.ok(original, `missing original price ${item.objectName}/${item.variantName}`);
      assert.equal(original.original_price, item.originalPrice);
      assert.equal(original.source, "官方原价");
    }

    const excluded = await db.get(
      `SELECT id FROM source_mappings
       WHERE source_key = 'qiandao_popmart'
         AND external_key IN (${excludedSpuIds.map(() => "?").join(", ")})`,
      excludedSpuIds
    );
    assert.equal(excluded, undefined);

    await db.run("DELETE FROM migrations WHERE id = ?", [
      "20261117_001_seed_hirono_xiaoye_and_zsiga_life_show_mini"
    ]);
    await runMigrations(filename);
    const duplicateCheck = await db.get(
      `SELECT
         (SELECT COUNT(*) FROM objects o
          JOIN categories c ON c.id = o.category_id
          WHERE c.name = '泡泡玛特' AND o.name = '小野系列' AND COALESCE(o.is_archived, 0) = 0) AS xiaoye_object_total,
         (SELECT COUNT(*) FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0) AS xiaoye_variant_total,
         (SELECT COUNT(*) FROM source_mappings
          WHERE source_key = 'qiandao_popmart' AND object_name = '小野系列') AS xiaoye_mapping_total,
         (SELECT COUNT(*) FROM source_mappings
          WHERE source_key = 'qiandao_popmart'
            AND object_name = 'Zsiga'
            AND variant_name IN ('放大的可爱','忙碌的脑袋','保留的期待','雨后的天空','很困的枕头')) AS zsiga_mini_mapping_total`,
      [xiaoye.id]
    );
    assert.equal(Number(duplicateCheck.xiaoye_object_total), 1);
    assert.equal(Number(duplicateCheck.xiaoye_variant_total), 7);
    assert.equal(Number(duplicateCheck.xiaoye_mapping_total), 7);
    assert.equal(Number(duplicateCheck.zsiga_mini_mapping_total), 5);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
