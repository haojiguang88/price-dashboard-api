import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import { runDatabaseMaintenanceOnce } from "../src/services/databaseMaintenanceScheduler";
import { shouldStartSignalCollector } from "../src/services/signal/signalCollectorScheduler";

test("database maintenance creates daily auto backup, prunes >14d auto backups, preserves manual backups, and prunes >30d non-running task logs", async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pd-db-maint-"));
  const dbPath = path.join(tempDir, "business.db");
  const backupDir = path.join(tempDir, "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const db = await open({ filename: dbPath, driver: sqlite3.Database });
  try {
    await db.exec(`
      CREATE TABLE task_center_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        task_key TEXT NOT NULL,
        trigger_type TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    // 1. Old completed run (ISO format, > 30 days) -> should be deleted
    await db.run(
      `INSERT INTO task_center_runs (task_id, task_key, trigger_type, status, started_at, created_at)
       VALUES (1, 'daily_job', 'scheduled', 'success', '2026-11-01T08:00:00.000Z', '2026-11-01T08:00:00.000Z')`
    );
    // 2. Old failed run (space format, > 30 days) -> should be deleted
    await db.run(
      `INSERT INTO task_center_runs (task_id, task_key, trigger_type, status, started_at, created_at)
       VALUES (1, 'daily_job', 'scheduled', 'failed', '2026-11-10 08:00:00', '2026-11-10 08:00:00')`
    );
    // 3. Old running run (> 30 days, still running) -> should be kept
    await db.run(
      `INSERT INTO task_center_runs (task_id, task_key, trigger_type, status, started_at, created_at)
       VALUES (1, 'daily_job', 'manual', 'running', '2026-11-01 08:00:00', '2026-11-01 08:00:00')`
    );
    // 4. Recent run (within 30 days) -> should be kept
    await db.run(
      `INSERT INTO task_center_runs (task_id, task_key, trigger_type, status, started_at, created_at)
       VALUES (1, 'daily_job', 'scheduled', 'success', '2026-12-10 08:00:00', '2026-12-10 08:00:00')`
    );

    // Seed old/recent auto backups and a manual backup
    fs.writeFileSync(path.join(backupDir, "auto_20261201.db"), "old-auto");
    fs.writeFileSync(path.join(backupDir, "auto_20261215.db"), "recent-auto");
    fs.writeFileSync(path.join(backupDir, "stable_20261101_manual.db"), "manual-keep");

    const now = new Date("2026-12-21T12:00:00+08:00");
    const first = await runDatabaseMaintenanceOnce({
      db,
      dbPath,
      backupDir,
      now
    });

    assert.equal(first.backupCreated, true);
    assert.equal(path.basename(first.backupPath), "auto_20261221.db");
    assert.equal(fs.existsSync(first.backupPath), true);
    assert.deepEqual(first.deletedBackups, ["auto_20261201.db"]);
    assert.equal(fs.existsSync(path.join(backupDir, "auto_20261201.db")), false);
    assert.equal(fs.existsSync(path.join(backupDir, "auto_20261215.db")), true);
    assert.equal(fs.existsSync(path.join(backupDir, "stable_20261101_manual.db")), true);
    assert.equal(first.deletedTaskRuns, 2);

    const remainingRuns = await db.all(
      "SELECT status, created_at FROM task_center_runs ORDER BY id"
    );
    assert.equal(remainingRuns.length, 2);
    assert.deepEqual(
      remainingRuns.map(row => row.status),
      ["running", "success"]
    );

    // Verify backup file itself is a valid SQLite database
    const backupDb = await open({ filename: first.backupPath, driver: sqlite3.Database });
    try {
      const check = await backupDb.get("PRAGMA integrity_check");
      assert.equal(check?.integrity_check, "ok");
    } finally {
      await backupDb.close();
    }

    // Running again on the same day should be idempotent (no duplicate backup)
    const second = await runDatabaseMaintenanceOnce({
      db,
      dbPath,
      backupDir,
      now
    });
    assert.equal(second.backupCreated, false);
    assert.equal(second.deletedTaskRuns, 0);
  } finally {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("signal collector scheduler is restricted to local deployment mode", () => {
  assert.equal(shouldStartSignalCollector("local", {}), true);
  assert.equal(shouldStartSignalCollector("local", { SIGNAL_COLLECTOR_DISABLED: "1" }), false);
  assert.equal(shouldStartSignalCollector("remote", {}), false);
  assert.equal(shouldStartSignalCollector("remote", { SIGNAL_COLLECTOR_DISABLED: "0" }), false);
});
