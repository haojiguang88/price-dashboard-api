import getDb from "../config/database";

export const RUNTIME_YOUPIN_TOKEN_KEY = "runtime_youpin_token";

const decodeJwtPayload = (token: string): Record<string, unknown> | null => {
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
};

const readJwtExpiry = (token: string) => {
  const payload = decodeJwtPayload(token);
  const expSeconds = Number(payload?.exp);
  if (!Number.isFinite(expSeconds) || expSeconds <= 0) return null;
  return new Date(expSeconds * 1000);
};

export const sanitizeYoupinToken = (raw: unknown) => {
  let value = String(raw ?? "").trim();
  if (!value) return "";
  value = value.replace(/^Bearer\s+/i, "").trim();
  if (
    (value.startsWith('"') && value.endsWith('"'))
    || (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
};

const parseStoredToken = (raw: unknown): string => {
  if (!raw) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      const parsed = JSON.parse(trimmed);
      return sanitizeYoupinToken(typeof parsed === "string" ? parsed : trimmed);
    } catch {
      return sanitizeYoupinToken(trimmed);
    }
  }
  return sanitizeYoupinToken(raw);
};

export const readRuntimeYoupinToken = async (db?: any): Promise<string> => {
  const database = db || await getDb();
  const row = await database.get(
    `SELECT preference_value
     FROM user_preferences
     WHERE user_key = 'default' AND preference_key = ?`,
    [RUNTIME_YOUPIN_TOKEN_KEY]
  );
  return parseStoredToken(row?.preference_value);
};

export const resolveYoupinToken = async (db?: any): Promise<string> => {
  const runtime = await readRuntimeYoupinToken(db);
  if (runtime) return runtime;
  return sanitizeYoupinToken(process.env.YOUPIN_TOKEN || "");
};

export const applyYoupinTokenToProcess = (token: string) => {
  const sanitized = sanitizeYoupinToken(token);
  if (sanitized) {
    process.env.YOUPIN_TOKEN = sanitized;
  }
};

export const hydrateRuntimeYoupinToken = async () => {
  try {
    const token = await readRuntimeYoupinToken();
    if (token) applyYoupinTokenToProcess(token);
  } catch (error) {
    console.warn("[youpin-token] failed to hydrate runtime token", error);
  }
};

export const saveRuntimeYoupinToken = async (rawToken: unknown, db?: any) => {
  const token = sanitizeYoupinToken(rawToken);
  if (!token) {
    return { error: "缺少 Token", status: 400 as const };
  }
  const expiresAt = readJwtExpiry(token);
  if (!expiresAt) {
    return { error: "Token 不是有效的 JWT，或无法读取过期时间", status: 400 as const };
  }
  if (expiresAt.getTime() <= Date.now()) {
    return { error: `Token 已过期（${expiresAt.toISOString()}）`, status: 400 as const };
  }

  const database = db || await getDb();
  const now = new Date().toISOString();
  await database.run(
    `INSERT INTO user_preferences
       (user_key, preference_key, preference_value, created_at, updated_at)
     VALUES ('default', ?, ?, ?, ?)
     ON CONFLICT(user_key, preference_key)
     DO UPDATE SET preference_value = excluded.preference_value, updated_at = excluded.updated_at`,
    [RUNTIME_YOUPIN_TOKEN_KEY, JSON.stringify(token), now, now]
  );
  applyYoupinTokenToProcess(token);
  return { token, expires_at: expiresAt.toISOString() };
};
