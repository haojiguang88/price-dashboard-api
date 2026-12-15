import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";

const expectedObjects = ["LABUBU系列", "小野系列", "星星人系列", "DIMOO", "哭娃"];

const expected = [
  {
    objectName: "LABUBU系列",
    variantName: "隐藏款-栗子可可",
    spuId: "650792849352414269",
    externalName: "隐藏款-栗子可可",
    query: "隐藏款-栗子可可"
  },
  {
    objectName: "LABUBU系列",
    variantName: "隐藏款-经典Hello Kitty",
    spuId: "972892492565379289",
    externalName: "隐藏款-经典Hello Kitty",
    query: "隐藏款-经典Hello Kitty"
  },
  {
    objectName: "LABUBU系列",
    variantName: "坐坐南瓜搪胶毛绒挂件",
    spuId: "770228491772788145",
    externalName: "坐坐南瓜搪胶毛绒挂件",
    query: "坐坐南瓜搪胶毛绒挂件"
  },
  {
    objectName: "小野系列",
    variantName: "Snoopy",
    spuId: "849231166039970984",
    externalName: "Snoopy",
    query: "小野 Snoopy"
  },
  {
    objectName: "小野系列",
    variantName: "小野兔毛绒公仔挂件",
    spuId: "980690281642872644",
    externalName: "小野兔毛绒公仔挂件",
    query: "小野兔毛绒公仔挂件"
  },
  {
    objectName: "星星人系列",
    variantName: "信使星搪胶毛绒吊卡",
    spuId: "1029937858422554983",
    externalName: "星星人经典系列信使星搪胶毛绒吊卡",
    query: "星星人经典系列信使星搪胶毛绒吊卡"
  },
  {
    objectName: "DIMOO",
    variantName: "心动特调搪胶毛绒吊卡",
    spuId: "892367665782359051",
    externalName: "心动特调搪胶毛绒吊卡",
    query: "心动特调搪胶毛绒吊卡"
  },
  {
    objectName: "DIMOO",
    variantName: "巴斯光年",
    spuId: "1016696267016807433",
    externalName: "巴斯光年",
    query: "DIMOO 巴斯光年"
  },
  {
    objectName: "哭娃",
    variantName: "初生白",
    spuId: "939128124711380880",
    externalName: "初生白",
    query: "哭娃 初生白"
  },
  {
    objectName: "哭娃",
    variantName: "毛绒公仔-粉色款",
    spuId: "887179147720302055",
    externalName: "毛绒公仔-粉色款",
    query: "CRYBABY 毛绒公仔-粉色款"
  }
];

test("seeds 10 long-cycle high-elasticity Qiandao Pop Mart SKUs", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "popmart-elastic-"));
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
      `SELECT id FROM migrations WHERE id = '20261214_002_add_qiandao_popmart_elastic_skus'`
    );
    assert.ok(applied);

    for (const objectName of expectedObjects) {
      const object = await db.get(
        `SELECT o.id, o.is_archived FROM objects o
         JOIN categories c ON c.id = o.category_id
         WHERE c.name = '泡泡玛特' AND o.name = ?`,
        [objectName]
      );
      assert.ok(object, `missing object ${objectName}`);
      assert.equal(Number(object.is_archived), 0);
    }

    for (const item of expected) {
      const variant = await db.get(
        `SELECT v.id, v.is_archived
           FROM variants v
           JOIN objects o ON o.id = v.object_id
           JOIN categories c ON c.id = o.category_id
          WHERE c.name = '泡泡玛特' AND o.name = ? AND v.name = ?`,
        [item.objectName, item.variantName]
      );
      assert.ok(variant, `missing variant ${item.objectName}/${item.variantName}`);
      assert.equal(Number(variant.is_archived), 0);

      const mapping = await db.get(
        `SELECT object_name, variant_name, external_name, status, external_meta_json
           FROM source_mappings
          WHERE source_key = 'qiandao_popmart' AND external_key = ?`,
        [item.spuId]
      );
      assert.ok(mapping, `missing mapping ${item.spuId}`);
      assert.equal(mapping.object_name, item.objectName);
      assert.equal(mapping.variant_name, item.variantName);
      assert.equal(mapping.external_name, item.externalName);
      assert.equal(mapping.status, "enabled");
      const meta = JSON.parse(String(mapping.external_meta_json || "{}"));
      assert.equal(meta.query, item.query);
      assert.equal(meta.spu_id, item.spuId);
    }

    const placeholder = await db.get(
      `SELECT v.is_archived
         FROM variants v
         JOIN objects o ON o.id = v.object_id
         JOIN categories c ON c.id = o.category_id
        WHERE c.name = '泡泡玛特' AND o.name = 'LABUBU系列' AND v.name = '3.0'`
    );
    if (placeholder) {
      assert.equal(Number(placeholder.is_archived), 1);
    }
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
