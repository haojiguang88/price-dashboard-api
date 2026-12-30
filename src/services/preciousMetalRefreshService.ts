import { execFile } from "child_process";
import path from "path";
import getDb, { getDatabasePath } from "../config/database";
import { buildTaskChildEnv, resolveTaskPython } from "../utils/taskExecutionEnv";
import {
  indexRongtongjinQuotes,
  RONGTONGJIN_QUOTE_URL,
  type RongtongjinQuoteItem,
  type RongtongjinQuotePayload
} from "./preciousMetalConverterService";

export const PRECIOUS_METAL_REFRESH_TIMEOUT_MS = 90_000;
export const PRECIOUS_METAL_LOOKBACK_DAYS = 30;

export const PRECIOUS_METAL_REFRESH_SYMBOLS = [
  {
    symbol: "XAUUSD",
    quoteCode: "XAU",
    source: "twelvedata",
    name: "黄金现货",
    market: "global",
    assetType: "precious_metal_anchor",
    sourceLabel: "Twelve Data / XAU/USD",
    unitScale: 1,
    label: "黄金"
  },
  {
    symbol: "SGE_AGTD",
    quoteCode: "Ag(T+D)",
    source: "tushare_sge",
    name: "白银延期 Ag(T+D)",
    market: "sge",
    assetType: "precious_metal_anchor",
    sourceLabel: "Tushare 上金所 Ag(T+D)",
    unitScale: 1000,
    label: "白银"
  },
  {
    symbol: "USDCNH",
    quoteCode: "USDCNH",
    source: "tushare_fxcm",
    name: "美元兑人民币",
    market: "global_fx",
    assetType: "currency_conversion_auxiliary",
    sourceLabel: "Tushare FXCM / USD/CNH",
    unitScale: 1,
    label: "汇率"
  }
] as const;

export type PreciousMetalRefreshAction =
  | "realtime_updated"
  | "official_updated"
  | "kept_official"
  | "skipped";

export type PreciousMetalRefreshSymbolResult = {
  symbol: string;
  trade_date: string;
  close: number | null;
  intraday: boolean;
  quote_time: string | null;
  action: PreciousMetalRefreshAction;
};

export type OfficialDailyRefreshResult = {
  success: boolean;
  message: string;
  inserted?: number;
  updated?: number;
  skipped?: number;
  latest_dates?: Record<string, string>;
  source_errors?: string[];
  failed_symbols?: string[];
};

type QuoteFetch = (input: string, init?: RequestInit) => Promise<Response>;
type OfficialRunner = () => Promise<OfficialDailyRefreshResult>;

type ShanghaiClock = {
  date: string;
  hour: number;
  weekday: string;
};

let inFlightPromise: Promise<PreciousMetalManualRefreshResult> | null = null;

export type PreciousMetalManualRefreshResult = {
  message: string;
  symbols: PreciousMetalRefreshSymbolResult[];
  official: OfficialDailyRefreshResult;
};

const parsePositiveNumber = (value: unknown) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
};

const parseJsonObject = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  try {
    const parsed = JSON.parse(String(value || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const shiftIsoDate = (isoDate: string, deltaDays: number) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + deltaDays)).toISOString().slice(0, 10);
};

const nextWeekday = (isoDate: string) => {
  let next = shiftIsoDate(isoDate, 1);
  while (true) {
    const weekday = new Date(`${next}T00:00:00Z`).getUTCDay();
    if (weekday !== 0 && weekday !== 6) return next;
    next = shiftIsoDate(next, 1);
  }
};

export const readShanghaiClock = (unixSeconds: number): ShanghaiClock | null => {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      weekday: "short",
      hourCycle: "h23"
    }).formatToParts(new Date(unixSeconds * 1000)).map(part => [part.type, part.value])
  );
  if (!parts.year || !parts.month || !parts.day) return null;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    weekday: String(parts.weekday || "")
  };
};

export const formatShanghaiQuoteTime = (unixSeconds: number) => {
  const clock = readShanghaiClock(unixSeconds);
  if (!clock) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date(unixSeconds * 1000)).map(part => [part.type, part.value])
  );
  return `${clock.date}T${parts.hour}:${parts.minute}:${parts.second}+08:00`;
};

export const resolveIntradayTradeDate = (symbol: string, unixSeconds: number): string | null => {
  const clock = readShanghaiClock(unixSeconds);
  if (!clock) return null;
  if (clock.weekday === "Sun") return null;
  if (clock.weekday === "Sat") {
    if (clock.hour >= 6) return null;
    if (symbol === "SGE_AGTD") return null;
    return shiftIsoDate(clock.date, -1);
  }
  if (
    symbol === "SGE_AGTD"
    && clock.hour >= 20
    && ["Mon", "Tue", "Wed", "Thu"].includes(clock.weekday)
  ) {
    return nextWeekday(clock.date);
  }
  return clock.date;
};

const scalePrice = (value: number | null, unitScale: number) => {
  if (value == null) return null;
  return value / unitScale;
};

export const parseRealtimeQuote = (
  item: RongtongjinQuoteItem | undefined,
  unitScale: number
) => {
  if (!item) return null;
  const closeRaw = parsePositiveNumber(item.newprice)
    ?? parsePositiveNumber(item.cur)
    ?? parsePositiveNumber(item.bidprice);
  if (closeRaw == null) return null;
  const close = scalePrice(closeRaw, unitScale);
  if (close == null || close <= 0) return null;
  const open = scalePrice(parsePositiveNumber(item.open), unitScale) ?? close;
  const high = scalePrice(parsePositiveNumber(item.high), unitScale) ?? close;
  const low = scalePrice(parsePositiveNumber(item.low), unitScale) ?? close;
  const stime = Number(item.stime);
  return {
    open,
    high,
    low,
    close,
    stime: Number.isFinite(stime) && stime > 0 ? stime : null,
    raw_item: item
  };
};

const isIntradayRaw = (rawJson: unknown) => parseJsonObject(rawJson).intraday === true;

const readExistingRow = async (db: any, symbol: string, tradeDate: string, source: string) => (
  db.get(
    `SELECT trade_date, close, raw_json
     FROM market_anchor_daily_prices
     WHERE symbol = ? AND trade_date = ? AND source = ?
     LIMIT 1`,
    [symbol, tradeDate, source]
  )
);

const readLatestRow = async (db: any, symbol: string, source: string) => (
  db.get(
    `SELECT trade_date, close, raw_json
     FROM market_anchor_daily_prices
     WHERE symbol = ? AND source = ? AND close IS NOT NULL
     ORDER BY trade_date DESC, id DESC
     LIMIT 1`,
    [symbol, source]
  )
);

export const applyIntradayQuotes = async (
  db: any,
  payload: RongtongjinQuotePayload,
  official?: OfficialDailyRefreshResult | null
): Promise<PreciousMetalRefreshSymbolResult[]> => {
  const quotes = indexRongtongjinQuotes(payload);
  const results: PreciousMetalRefreshSymbolResult[] = [];

  for (const config of PRECIOUS_METAL_REFRESH_SYMBOLS) {
    const parsed = parseRealtimeQuote(quotes[config.quoteCode], config.unitScale);
    const latestBefore = await readLatestRow(db, config.symbol, config.source);
    if (!parsed || parsed.stime == null) {
      results.push({
        symbol: config.symbol,
        trade_date: String(latestBefore?.trade_date || ""),
        close: latestBefore?.close ?? null,
        intraday: isIntradayRaw(latestBefore?.raw_json),
        quote_time: null,
        action: official?.success ? "official_updated" : "skipped"
      });
      continue;
    }

    const tradeDate = resolveIntradayTradeDate(config.symbol, parsed.stime);
    const quoteTime = formatShanghaiQuoteTime(parsed.stime);
    if (!tradeDate) {
      results.push({
        symbol: config.symbol,
        trade_date: String(latestBefore?.trade_date || ""),
        close: latestBefore?.close ?? null,
        intraday: isIntradayRaw(latestBefore?.raw_json),
        quote_time: quoteTime || null,
        action: "skipped"
      });
      continue;
    }

    const existing = await readExistingRow(db, config.symbol, tradeDate, config.source);
    if (existing && !isIntradayRaw(existing.raw_json)) {
      results.push({
        symbol: config.symbol,
        trade_date: tradeDate,
        close: Number(existing.close),
        intraday: false,
        quote_time: quoteTime || null,
        action: "kept_official"
      });
      continue;
    }

    const rawJson = JSON.stringify({
      intraday: true,
      realtime_source: "ytj9999",
      quote_time: quoteTime,
      quote_code: config.quoteCode,
      raw_item: parsed.raw_item
    });
    await db.run(
      `INSERT INTO market_anchor_daily_prices
        (symbol, name, market, asset_type, trade_date, open, high, low, close, source, source_label, raw_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(symbol, trade_date, source) DO UPDATE SET
         name = excluded.name,
         market = excluded.market,
         asset_type = excluded.asset_type,
         open = excluded.open,
         high = excluded.high,
         low = excluded.low,
         close = excluded.close,
         source_label = excluded.source_label,
         raw_json = excluded.raw_json,
         updated_at = datetime('now')`,
      [
        config.symbol,
        config.name,
        config.market,
        config.assetType,
        tradeDate,
        parsed.open,
        parsed.high,
        parsed.low,
        parsed.close,
        config.source,
        config.sourceLabel,
        rawJson
      ]
    );
    results.push({
      symbol: config.symbol,
      trade_date: tradeDate,
      close: parsed.close,
      intraday: true,
      quote_time: quoteTime || null,
      action: "realtime_updated"
    });
  }

  return results;
};

const formatPrice = (symbol: string, close: number | null) => {
  if (close == null || !Number.isFinite(close)) return "--";
  return symbol === "SGE_AGTD" ? close.toFixed(3) : close.toFixed(close >= 100 ? 2 : 3);
};

const formatQuoteClock = (quoteTime: string | null) => {
  const match = String(quoteTime || "").match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "";
};

export const buildManualRefreshMessage = (symbols: PreciousMetalRefreshSymbolResult[]) => {
  const parts = PRECIOUS_METAL_REFRESH_SYMBOLS.map(config => {
    const item = symbols.find(row => row.symbol === config.symbol);
    if (!item || item.close == null) return `${config.label} --`;
    const price = formatPrice(config.symbol, item.close);
    if (item.intraday) {
      const clock = formatQuoteClock(item.quote_time);
      return `${config.label} ${price}（盘中${clock ? ` ${clock}` : ""}）`;
    }
    return `${config.label} ${price}`;
  });
  return `手动更新完成：${parts.join("，")}`;
};

const runOfficialDailyUpdate = async (): Promise<OfficialDailyRefreshResult> => {
  const scriptPath = path.join(__dirname, "../../scripts/business/precious_metal_market.py");
  const pythonBin = resolveTaskPython();
  const args = [
    scriptPath,
    "--db",
    getDatabasePath(),
    "--mode",
    "update",
    "--symbols",
    "XAUUSD,SGE_AGTD,USDCNH",
    "--lookback-days",
    String(PRECIOUS_METAL_LOOKBACK_DAYS)
  ];

  return new Promise((resolve) => {
    execFile(pythonBin, args, {
      cwd: path.join(__dirname, "../.."),
      env: buildTaskChildEnv(),
      timeout: PRECIOUS_METAL_REFRESH_TIMEOUT_MS,
      maxBuffer: 1024 * 1024 * 10
    }, (error, stdout, stderr) => {
      const lines = String(stdout || "").trim().split("\n").filter(Boolean);
      let parsed: any = null;
      try {
        parsed = JSON.parse(lines[lines.length - 1] || "{}");
      } catch {
        parsed = null;
      }
      if (error || parsed?.success === false) {
        resolve({
          success: false,
          message: parsed?.message || String(stderr || "").trim() || String((error as Error | null)?.message || "官方日线更新失败"),
          inserted: parsed?.inserted,
          updated: parsed?.updated,
          skipped: parsed?.skipped,
          latest_dates: parsed?.latest_dates,
          source_errors: parsed?.source_errors,
          failed_symbols: parsed?.failed_symbols
        });
        return;
      }
      resolve({
        success: true,
        message: parsed?.message || "官方日线更新完成",
        inserted: parsed?.inserted,
        updated: parsed?.updated,
        skipped: parsed?.skipped,
        latest_dates: parsed?.latest_dates,
        source_errors: parsed?.source_errors,
        failed_symbols: parsed?.failed_symbols
      });
    });
  });
};

export const formatRealtimeFetchError = (error: unknown): string => {
  const err = error as { name?: string; message?: string; code?: string; cause?: { code?: string; message?: string; name?: string } } | null;
  const rawMessage = String(err?.message || "").trim();
  const causeCode = String(err?.cause?.code || err?.code || "").trim();
  const causeMessage = String(err?.cause?.message || "").trim();
  const combined = `${err?.name || ""} ${rawMessage} ${causeCode} ${causeMessage}`;

  if (/TimeoutError|AbortError|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT|timed out|timeout/i.test(combined)) {
    return "盘中实时行情接口（融通金 i.ytj9999.com）请求超时，请检查当前网络或代理分流后重试";
  }
  if (/ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|socket disconnected|TLS|SSL/i.test(combined)) {
    const codeLabel = causeCode || "连接中断";
    return `盘中实时行情接口（融通金 i.ytj9999.com）连接被断开（${codeLabel}），请检查本机网络或代理直连规则后重试`;
  }
  if (rawMessage && rawMessage !== "fetch failed") {
    return causeCode ? `${rawMessage}（${causeCode}）` : rawMessage;
  }
  if (causeCode || causeMessage) {
    return `盘中实时行情接口（融通金 i.ytj9999.com）请求失败（${[causeCode, causeMessage].filter(Boolean).join(": ")}）`;
  }
  return "盘中实时行情接口（融通金 i.ytj9999.com）读取失败，请稍后重试";
};

const fetchRealtimePayload = async (fetcher: QuoteFetch) => {
  const response = await fetcher(RONGTONGJIN_QUOTE_URL, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) {
    throw new Error(`融通金实时行情接口返回异常 HTTP ${response.status}`);
  }
  return await response.json() as RongtongjinQuotePayload;
};

const writeRefreshAuditLog = async (db: any, message: string, status: "success" | "error") => {
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO audit_logs
      (id, timestamp, module, action, target, status, detail, entity_id, path, domain, workspace, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `precious_metal_manual_refresh_${Date.now()}`,
      now,
      "贵金属大盘行情",
      "manual_refresh",
      "XAUUSD / SGE_AGTD / USDCNH",
      status,
      message,
      "precious_metal_market_update",
      "/market/precious-metals",
      "business",
      "business",
      now,
      now
    ]
  ).catch(() => undefined);
};

const updateTaskStatus = async (db: any, status: "success" | "error", message: string) => {
  await db.run(
    `UPDATE task_center_tasks
     SET last_run_at = ?, last_status = ?, last_message = ?, updated_at = CURRENT_TIMESTAMP
     WHERE task_key = 'precious_metal_market_update'`,
    [new Date().toISOString(), status, message]
  ).catch(() => undefined);
};

const runManualRefresh = async (options: {
  fetchQuotes?: QuoteFetch;
  runOfficial?: OfficialRunner;
} = {}): Promise<PreciousMetalManualRefreshResult> => {
  const db = await getDb();
  let official: OfficialDailyRefreshResult;
  try {
    official = await (options.runOfficial || runOfficialDailyUpdate)();
  } catch (error) {
    official = {
      success: false,
      message: (error as Error).message || "官方日线更新失败"
    };
  }

  let symbols: PreciousMetalRefreshSymbolResult[] = [];
  try {
    const payload = await fetchRealtimePayload(options.fetchQuotes || fetch);
    symbols = await applyIntradayQuotes(db, payload, official);
  } catch (error) {
    const reason = formatRealtimeFetchError(error);
    const officialChanged = official.success && ((official.inserted ?? 0) > 0 || (official.updated ?? 0) > 0);
    const suffix = officialChanged
      ? `；官方日线已先同步（新增 ${official.inserted ?? 0}，更新 ${official.updated ?? 0}）`
      : !official.success
        ? `；官方日线也未成功（${official.message}）`
        : "";
    const message = `手动更新失败：${reason}${suffix}`;
    await updateTaskStatus(db, official.success ? "success" : "error", official.success ? `${official.message}；${message}` : message);
    await writeRefreshAuditLog(db, message, "error");
    throw new Error(message);
  }

  const message = buildManualRefreshMessage(symbols);
  const warning = official.success ? "" : `；官方日线未完成：${official.message}`;
  const fullMessage = `${message}${warning}`;
  await updateTaskStatus(db, "success", fullMessage);
  await writeRefreshAuditLog(db, fullMessage, "success");
  return { message: fullMessage, symbols, official };
};

export const refreshPreciousMetalMarketManual = async (options: {
  fetchQuotes?: QuoteFetch;
  runOfficial?: OfficialRunner;
} = {}) => {
  if (inFlightPromise) return inFlightPromise;
  inFlightPromise = runManualRefresh(options).finally(() => {
    inFlightPromise = null;
  });
  return inFlightPromise;
};

export const readIntradayFlags = (rawJson: unknown) => {
  const parsed = parseJsonObject(rawJson);
  const isIntraday = parsed.intraday === true;
  return {
    is_intraday: isIntraday,
    intraday_quote_time: isIntraday ? String(parsed.quote_time || "") : null
  };
};
