import assert from "node:assert/strict";
import test from "node:test";
import {
  elevateHealthWithYoupinAuth,
  parseYoupinTokenAuthStatus
} from "../src/services/workspaceTaskCenterService";

// CS2 日更已切 App 匿名行情，任务健康不再叠加 token 灯。
// 这些 helper 仍给「更新 Token」入口用。

const fakeJwt = (expSeconds: number) => {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds, jti: "test" })).toString("base64url");
  return `${header}.${payload}.sig`;
};

test("missing Youpin token is missing and elevates healthy task to warning", () => {
  const auth = parseYoupinTokenAuthStatus("", new Date("2026-12-15T01:00:00.000Z"));
  assert.equal(auth.configured, false);
  assert.equal(auth.status, "missing");
  assert.equal(auth.expires_at, null);
  const elevated = elevateHealthWithYoupinAuth(
    { status: "healthy", severity: "ok", reason: "任务执行正常" },
    auth
  );
  assert.equal(elevated.severity, "warning");
  assert.equal(elevated.status, "auth_missing");
  assert.match(elevated.reason, /未配置悠悠 Token/);
});

test("Youpin token expiring within 48 hours is warning", () => {
  const now = new Date("2026-12-15T01:00:00.000Z");
  const exp = Math.floor(now.getTime() / 1000) + 36 * 3600;
  const auth = parseYoupinTokenAuthStatus(fakeJwt(exp), now);
  assert.equal(auth.configured, true);
  assert.equal(auth.status, "expiring_soon");
  assert.ok(auth.remaining_hours !== null && auth.remaining_hours <= 48);
  assert.ok(!JSON.stringify(auth).includes(fakeJwt(exp)));
  const elevated = elevateHealthWithYoupinAuth(
    { status: "healthy", severity: "ok", reason: "任务执行正常" },
    auth
  );
  assert.equal(elevated.severity, "warning");
  assert.match(elevated.reason, /剩余 36 小时/);
});

test("expired Youpin token is critical", () => {
  const now = new Date("2026-12-15T01:00:00.000Z");
  const exp = Math.floor(now.getTime() / 1000) - 3600;
  const auth = parseYoupinTokenAuthStatus(fakeJwt(exp), now);
  assert.equal(auth.status, "expired");
  assert.ok((auth.remaining_hours || 0) <= 0);
  const elevated = elevateHealthWithYoupinAuth(
    { status: "healthy", severity: "ok", reason: "任务执行正常" },
    auth
  );
  assert.equal(elevated.severity, "critical");
  assert.equal(elevated.status, "auth_expired");
  assert.match(elevated.reason, /已过期/);
});

test("Youpin token expiring within 72 hours is warning", () => {
  const now = new Date("2026-12-15T01:00:00.000Z");
  const exp = Math.floor(now.getTime() / 1000) + 60 * 3600;
  const auth = parseYoupinTokenAuthStatus(fakeJwt(exp), now);
  assert.equal(auth.status, "expiring_soon");
  assert.ok(auth.remaining_hours !== null && auth.remaining_hours <= 72);
  const elevated = elevateHealthWithYoupinAuth(
    { status: "healthy", severity: "ok", reason: "任务执行正常" },
    auth
  );
  assert.equal(elevated.severity, "warning");
});

test("healthy Youpin token more than 72 hours out stays ok", () => {
  const now = new Date("2026-12-15T01:00:00.000Z");
  const exp = Math.floor(now.getTime() / 1000) + 96 * 3600;
  const auth = parseYoupinTokenAuthStatus(fakeJwt(exp), now);
  assert.equal(auth.status, "ok");
  const elevated = elevateHealthWithYoupinAuth(
    { status: "healthy", severity: "ok", reason: "任务执行正常" },
    auth
  );
  assert.equal(elevated.severity, "ok");
  assert.equal(elevated.status, "healthy");
});
