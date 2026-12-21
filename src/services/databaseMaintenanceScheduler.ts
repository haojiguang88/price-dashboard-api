import fs from "fs";
import path from "path";
import type { Database } from "sqlite";
import getDb, { getDatabasePath } from "../config/database";

const AUTO_BACKUP_FILE_RE = /^auto_(\d{8})\.db$/;
const DEFAULT_BACKUP_RETENTION_DAYS = 14;
const DEFAULT_TASK_RUN_RETENTION_DAYS = 30;
const INITIAL_DELAY_MS = 30 * 1000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface DatabaseMaintenanceOptions {
  db?: Database;
  dbPath?: string;
  backupDir?: string;
  now?: Date;
  backupRetentionDays?: number;
  taskRunRetentionDays?: number;
}

export interface DatabaseMaintenanceResult {
  backupCreated: boolean;
  backupPath: string;
  deletedBackups: string[];
  deletedTaskRuns: number;
}

const pad2 = (value: number) => String(value).padStart(2, "0");

const formatLocalDateStamp = (date: Date) => (
  `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`
);

const formatUtcDateOnly = (date: Date) => (
  `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
);

const parseStampToDayIndex = (stamp: string): number | null => {
  if (!/^\d{8}$/.test(stamp)) return null;
  const year = Number(stamp.slice(0, 4));
  const month = Number(stamp.slice(4, 6));
  const day = Number(stamp.slice(6, 8));
  const ms = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(ms)) return null;
  return Math.floor(ms / (24 * 60 * 60 * 1000));
};

const escapeSqliteString = (value: string) => value.replace(/'/g, "''");

const isMaintenanceDisabled = (env: NodeJS.ProcessEnv = process.env) => (
  String(env.DB_MAINTENANCE_DISABLED || "").trim() === "1"
);

export const runDatabaseMaintenanceOnce = async (
  options: DatabaseMaintenanceOptions = {}
): Promise<DatabaseMaintenanceResult> => {
  const now = options.now ?? new Date();
  const dbPath = options.dbPath ?? getDatabasePath();
  const backupDir = options.backupDir ?? path.join(path.dirname(dbPath), "backups");
  const backupRetentionDays = Math.max(1, options.backupRetentionDays ?? DEFAULT_BACKUP_RETENTION_DAYS);
  const taskRunRetentionDays = Math.max(1, options.taskRunRetentionDays ?? DEFAULT_TASK_RUN_RETENTION_DAYS);
  const db = options.db ?? await getDb();

  fs.mkdirSync(backupDir, { recursive: true });

  const todayStamp = formatLocalDateStamp(now);
  const backupPath = path.join(backupDir, `auto_${todayStamp}.db`);
  let backupCreated = false;

  if (!fs.existsSync(backupPath)) {
    const tmpPath = `${backupPath}.tmp`;
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
    try {
      await db.exec(`VACUUM INTO '${escapeSqliteString(tmpPath)}'`);
      fs.renameSync(tmpPath, backupPath);
      backupCreated = true;
    } catch (error) {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
      throw error;
    }
  }

  const todayDayIndex = parseStampToDayIndex(todayStamp);
  const deletedBackups: string[] = [];
  if (todayDayIndex !== null) {
    for (const entry of fs.readdirSync(backupDir)) {
      const match = AUTO_BACKUP_FILE_RE.exec(entry);
      if (!match) continue;
      const fileDayIndex = parseStampToDayIndex(match[1]);
      if (fileDayIndex === null) continue;
      if (todayDayIndex - fileDayIndex > backupRetentionDays) {
        const fullPath = path.join(backupDir, entry);
        fs.unlinkSync(fullPath);
        deletedBackups.push(entry);
      }
    }
  }

  let deletedTaskRuns = 0;
  const taskRunsTable = await db.get(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'task_center_runs'`
  );
  if (taskRunsTable) {
    const cutoffDate = new Date(now.getTime() - taskRunRetentionDays * 24 * 60 * 60 * 1000);
    const cutoffDateStr = formatUtcDateOnly(cutoffDate);
    const result = await db.run(
      `DELETE FROM task_center_runs
        WHERE COALESCE(status, '') != 'running'
          AND substr(COALESCE(created_at, started_at, ''), 1, 10) != ''
          AND substr(COALESCE(created_at, started_at, ''), 1, 10) < ?`,
      [cutoffDateStr]
    );
    deletedTaskRuns = Number(result?.changes || 0);
  }

  return {
    backupCreated,
    backupPath,
    deletedBackups,
    deletedTaskRuns
  };
};

let initialTimer: NodeJS.Timeout | null = null;
let intervalTimer: NodeJS.Timeout | null = null;
let maintenanceRunning = false;

const guardedMaintenanceTick = async () => {
  if (maintenanceRunning) return;
  maintenanceRunning = true;
  try {
    const result = await runDatabaseMaintenanceOnce();
    if (result.backupCreated || result.deletedBackups.length > 0 || result.deletedTaskRuns > 0) {
      console.log("[db-maintenance] completed", {
        backupCreated: result.backupCreated,
        backupFile: path.basename(result.backupPath),
        deletedBackups: result.deletedBackups.length,
        deletedTaskRuns: result.deletedTaskRuns
      });
    }
  } catch (error) {
    console.warn(
      "[db-maintenance] failed:",
      error instanceof Error ? error.message : error
    );
  } finally {
    maintenanceRunning = false;
  }
};

export const startDatabaseMaintenanceScheduler = () => {
  if (isMaintenanceDisabled()) {
    console.log("[db-maintenance] disabled by DB_MAINTENANCE_DISABLED=1");
    return;
  }
  if (initialTimer || intervalTimer) return;
  initialTimer = setTimeout(() => {
    initialTimer = null;
    void guardedMaintenanceTick();
  }, INITIAL_DELAY_MS);
  intervalTimer = setInterval(() => {
    void guardedMaintenanceTick();
  }, CHECK_INTERVAL_MS);
  console.log("[db-maintenance] scheduler started (daily auto backup + 30d task log retention)");
};

export const stopDatabaseMaintenanceScheduler = () => {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
};
