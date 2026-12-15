import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";

test("seeds the CSGO research topic as a tag only", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "csgo-research-topic-tag-"));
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

    const tag = await db.get(
      `SELECT name, domain, workspace, tag_group, color, description, applicable_scopes, status
       FROM workspace_tags
       WHERE workspace = 'business' AND name = 'CSGO研究专题'`
    );

    assert.ok(tag);
    assert.equal(tag.domain, "business");
    assert.equal(tag.tag_group, "结构");
    assert.equal(tag.color, "purple");
    assert.equal(tag.status, "active");
    assert.match(tag.description, /只建标签/);
    assert.deepEqual(JSON.parse(tag.applicable_scopes), ["category", "object", "variant"]);

    const category = await db.get(
      `SELECT id FROM categories WHERE name IN ('CSGO', 'CSGO研究专题', 'CSGO皮肤')`
    );
    assert.equal(category, undefined);

    await db.run(
      "DELETE FROM migrations WHERE id = ?",
      ["20260912_001_seed_csgo_research_topic_tag"]
    );
    await runMigrations(filename);
    const duplicateCheck = await db.get(
      `SELECT COUNT(*) AS total
       FROM workspace_tags
       WHERE workspace = 'business' AND name = 'CSGO研究专题'`
    );
    assert.equal(Number(duplicateCheck.total), 1);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
