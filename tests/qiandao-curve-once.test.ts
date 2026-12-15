import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const venvPython = path.join(__dirname, "..", ".venv", "bin", "python");
const pythonBin = process.env.TASK_CENTER_PYTHON || (existsSync(venvPython) ? venvPython : "python3");
const exportDir = path.join(__dirname, "..", "scripts", "business", "qiandao");

function runPython(code: string, extraEnv: Record<string, string> = {}) {
  const result = spawnSync(pythonBin, ["-c", code], {
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
    cwd: exportDir
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout.trim();
}

test("365 curve is requested only for new or never-filled SKUs", () => {
  const out = runPython(`
import sqlite3, tempfile, os
from export_spu_list import spus_needing_curve

fd, db = tempfile.mkstemp(suffix=".db")
os.close(fd)
conn = sqlite3.connect(db)
conn.execute("""
CREATE TABLE market_trades (
  external_id TEXT, category TEXT, object_name TEXT, variant TEXT,
  source_key TEXT, trade_date TEXT
)
""")
conn.executemany(
    "INSERT INTO market_trades VALUES (?,?,?,?,?,?)",
    [
        ("qiandao:curve365|old-spu|2026-01-01", "泡泡玛特", "老品", "", "qiandao_popmart", "2026-01-01"),
        ("qiandao:tick|days-spu|1", "泡泡玛特", "有成交", "", "qiandao_popmart", "2026-01-01"),
        ("qiandao:tick|days-spu|2", "泡泡玛特", "有成交", "", "qiandao_popmart", "2026-01-02"),
        ("qiandao:tick|once-spu|1", "泡泡玛特", "只一天", "", "qiandao_popmart", "2026-01-01"),
    ],
)
conn.commit()
conn.close()
spus = [
    {"spu_id": "old-spu", "category": "泡泡玛特", "object_name": "老品", "variant_name": ""},
    {"spu_id": "days-spu", "category": "泡泡玛特", "object_name": "有成交", "variant_name": ""},
    {"spu_id": "once-spu", "category": "泡泡玛特", "object_name": "只一天", "variant_name": ""},
    {"spu_id": "new-spu", "category": "泡泡玛特", "object_name": "新品", "variant_name": ""},
]
need = [item["spu_id"] for item in spus_needing_curve(db, spus)]
os.unlink(db)
print(",".join(need))
`)
  assert.equal(out, "once-spu,new-spu");
});

test("qd_daily.sh skips 365 fetch unless the SPU is on the curve list", () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "qd-curve-"));
  try {
    writeFileSync(
      path.join(tmp, "spu_curve.txt"),
      "# comment\n927988138113005044 姜饼人\n",
      "utf8"
    );
    const script = `
curve_needed() {
  local spu="$1"
  [ -f "$CURVE_LIST" ] || return 1
  grep -E -q "^\${spu}([[:space:]]|$)" "$CURVE_LIST"
}
CURVE_LIST="${tmp}/spu_curve.txt"
curve_needed "927988138113005044" && echo new_yes || echo new_no
curve_needed "999999999999999999" && echo old_yes || echo old_no
`
    const result = spawnSync("bash", ["-c", script], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "new_yes\nold_no");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("a second qiandao daily start is skipped, not a failure", () => {
  const out = runPython(`
import json, os, subprocess, sys, tempfile, time
from pathlib import Path
from run_goclient_daily import AlreadyRunning, acquire_lock, already_running_payload

lock_path = Path(tempfile.mkdtemp()) / ".qd_daily.lock"
holder = subprocess.Popen(
    [sys.executable, "-c", """
import fcntl, os, time, sys
path = sys.argv[1]
handle = open(path, "a+", encoding="utf-8")
fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
handle.seek(0)
handle.truncate()
handle.write(str(os.getpid()))
handle.flush()
time.sleep(30)
""" , str(lock_path)],
)
try:
    deadline = time.time() + 5
    while time.time() < deadline:
        if lock_path.exists() and lock_path.read_text(encoding="utf-8").strip():
            break
        time.sleep(0.05)
    try:
        acquire_lock(lock_path)
        raise SystemExit("expected AlreadyRunning")
    except AlreadyRunning as exc:
        payload = already_running_payload(exc)
        assert payload["success"] is True
        assert payload["skipped"] is True
        assert payload["already_running"] is True
        print(json.dumps({"ok": True, "pid": payload["pid"]}, ensure_ascii=False))
finally:
    holder.terminate()
    holder.wait(timeout=5)
`)
  const payload = JSON.parse(out);
  assert.equal(payload.ok, true);
  assert.equal(typeof payload.pid, "number");
});
