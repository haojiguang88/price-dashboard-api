export type MarketBookLevel = {
  side: "ask" | "bid";
  price: number;
  qty: number;
};

export type MarketBookSummary = {
  source_key: string;
  flash_min_price: number | null;
  flash_selling_qty: number | null;
  ask_qty: number | null;
  bid_qty: number | null;
  bid_price: number | null;
  display_price: number | null;
  price_kind: string;
  avg_deal_price: number | null;
  sweep_hint: boolean;
  trade_count: number;
  ask_levels: MarketBookLevel[];
  bid_levels: MarketBookLevel[];
};

export type MarketTradeRow = {
  id: number;
  external_id: string;
  traded_at: string;
  trade_date: string;
  price: number;
  qty: number;
  buyer_account_id: string | null;
  seller_account_id: string | null;
};

const toNumberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toIntOrNull = (value: unknown) => {
  const number = toNumberOrNull(value);
  return number === null ? null : Math.trunc(number);
};

export const marketBookTableExists = async (db: any) => {
  const row = await db.get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'market_book_snapshots'"
  );
  return Boolean(row);
};

export const marketTradesTableExists = async (db: any) => {
  const row = await db.get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'market_trades'"
  );
  return Boolean(row);
};

export const QIANGDAO_DAILY_VOLUME_CATEGORIES = ["泡泡玛特", "宝可梦"] as const;

const QIANGDAO_DAILY_VOLUME_CATEGORY_SET = new Set<string>(QIANGDAO_DAILY_VOLUME_CATEGORIES);

export const shouldAttachQiandaoDailyVolume = (category: unknown) => (
  QIANGDAO_DAILY_VOLUME_CATEGORY_SET.has(String(category || "").trim())
);

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const shanghaiDateKey = (value = new Date()) => (
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(value)
);

export const shiftDateKey = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
};

export type QiandaoVolumeRankingItem = {
  label: string;
  category_name: string;
  object_name: string;
  variant_name: string;
  qty_30d: number;
  days_30d: number;
  avg_30d: number;
  qty_prev_30d: number;
  qty_change: number;
  qty_change_percent: number | null;
  window_start: string;
  window_end: string;
};

export const loadQiandaoThirtyDayVolumeRanking = async (
  db: any,
  options: { asOfDate?: string; limit?: number } = {}
): Promise<QiandaoVolumeRankingItem[]> => {
  if (!(await marketTradesTableExists(db))) return [];
  const asOfDate = DATE_ONLY.test(String(options.asOfDate || ""))
    ? String(options.asOfDate)
    : shanghaiDateKey();
  const limit = Number.isInteger(options.limit) && Number(options.limit) > 0
    ? Math.min(Number(options.limit), 200)
    : null;
  const lastStart = shiftDateKey(asOfDate, -29);
  const prevStart = shiftDateKey(asOfDate, -59);
  const placeholders = QIANGDAO_DAILY_VOLUME_CATEGORIES.map(() => "?").join(", ");
  const params: Array<string | number> = [
    lastStart,
    lastStart,
    prevStart,
    lastStart,
    ...QIANGDAO_DAILY_VOLUME_CATEGORIES,
    prevStart
  ];
  const limitSql = limit == null ? "" : " LIMIT ?";
  if (limit != null) params.push(limit);
  const rows = await db.all(
    `SELECT
        category,
        object_name,
        COALESCE(variant, '') AS variant,
        SUM(CASE WHEN trade_date >= ? THEN COALESCE(qty, 1) ELSE 0 END) AS qty_30d,
        COUNT(DISTINCT CASE WHEN trade_date >= ? THEN trade_date END) AS days_30d,
        SUM(
          CASE
            WHEN trade_date >= ? AND trade_date < ? THEN COALESCE(qty, 1)
            ELSE 0
          END
        ) AS qty_prev_30d
     FROM market_trades
     WHERE category IN (${placeholders})
       AND trade_date >= ?
     GROUP BY category, object_name, COALESCE(variant, '')
     HAVING qty_30d > 0
     ORDER BY qty_30d DESC, days_30d DESC, object_name ASC${limitSql}`,
    params
  );

  return (rows || []).map((row: any) => {
    const qty30 = Math.trunc(Number(row.qty_30d) || 0);
    const days30 = Math.trunc(Number(row.days_30d) || 0);
    const prev30 = Math.trunc(Number(row.qty_prev_30d) || 0);
    const category = String(row.category || "").trim();
    const objectName = String(row.object_name || "").trim();
    const variantName = String(row.variant || "").trim();
    return {
      label: [category, objectName, variantName].filter(Boolean).join(" / "),
      category_name: category,
      object_name: objectName,
      variant_name: variantName,
      qty_30d: qty30,
      days_30d: days30,
      avg_30d: days30 > 0 ? Math.round((qty30 / days30) * 10) / 10 : 0,
      qty_prev_30d: prev30,
      qty_change: qty30 - prev30,
      qty_change_percent: prev30 > 0 ? Math.round(((qty30 - prev30) / prev30) * 1000) / 10 : null,
      window_start: lastStart,
      window_end: asOfDate
    };
  });
};

const tradeTargetKey = (category: string, objectName: string, variant: string) => (
  [category, objectName, variant].join("|")
);

export const attachDailyTradeVolumes = async <T extends {
  category?: string;
  object_name?: string;
  variant?: string;
  date?: string;
}>(db: any, records: T[]) => {
  if (!records.length || !(await marketTradesTableExists(db))) {
    return records.map((record) => ({ ...record, trade_volume: 0 }));
  }

  const targets = [...new Map(records.map((record) => {
    const category = String(record.category || "").trim();
    const objectName = String(record.object_name || "").trim();
    const variant = String(record.variant || "").trim();
    return [`${tradeTargetKey(category, objectName, variant)}`, { category, objectName, variant }];
  })).values()].filter((item) => item.category && item.objectName);

  if (!targets.length) {
    return records.map((record) => ({ ...record, trade_volume: 0 }));
  }

  const volumeByKey = new Map<string, number>();
  for (const target of targets) {
    const rows = await db.all(
      `SELECT trade_date,
              COALESCE(SUM(COALESCE(qty, 1)), 0) AS trade_volume
       FROM market_trades
       WHERE category = ?
         AND object_name = ?
         AND COALESCE(variant, '') = ?
       GROUP BY trade_date`,
      [target.category, target.objectName, target.variant]
    );
    for (const row of rows || []) {
      volumeByKey.set(
        `${tradeTargetKey(target.category, target.objectName, target.variant)}|${String(row.trade_date || "").slice(0, 10)}`,
        Number(row.trade_volume || 0)
      );
    }
  }

  return records.map((record) => {
    const category = String(record.category || "").trim();
    const objectName = String(record.object_name || "").trim();
    const variant = String(record.variant || "").trim();
    const date = String(record.date || "").slice(0, 10);
    return {
      ...record,
      trade_volume: volumeByKey.get(`${tradeTargetKey(category, objectName, variant)}|${date}`) || 0
    };
  });
};

const bookTargetKey = (category: string, objectName: string, variant: string, date: string) => (
  [category, objectName, variant, date].join("|")
);

const preferredBookSource = (recordSource: string) => (
  recordSource.includes("见宝") ? "jianbao_market" : "qiandao_popmart"
);

export const attachMarketBooks = async (
  db: any,
  records: Array<{ category?: string; object_name?: string; variant?: string; date?: string; price_kind?: string | null; source?: string | null }>,
  sourceKey?: string
) => {
  if (!records.length || !(await marketBookTableExists(db))) {
    return records.map((record) => ({ ...record, book: null }));
  }

  const keys = [...new Set(records.map((record) => ({
    category: String(record.category || "").trim(),
    object_name: String(record.object_name || "").trim(),
    variant: String(record.variant || "").trim(),
    date: String(record.date || "").slice(0, 10)
  })).filter((item) => item.category && item.object_name && item.date))];

  if (!keys.length) {
    return records.map((record) => ({ ...record, book: null }));
  }

  const snapshotParams = [
    ...(sourceKey ? [sourceKey] : []),
    ...keys.flatMap((item) => [item.category, item.object_name, item.variant, item.date])
  ];
  const snapshots = await db.all(
    `SELECT *
     FROM market_book_snapshots
     WHERE ${sourceKey ? "source_key = ? AND " : ""}(${keys.map(() => "(category = ? AND object_name = ? AND COALESCE(variant, '') = ? AND date = ?)").join(" OR ")})`,
    snapshotParams
  );

  const snapshotsByKey = new Map<string, any[]>();
  for (const snapshot of snapshots || []) {
    const key = bookTargetKey(
      String(snapshot.category || "").trim(),
      String(snapshot.object_name || "").trim(),
      String(snapshot.variant || "").trim(),
      String(snapshot.date || "").slice(0, 10)
    );
    const list = snapshotsByKey.get(key) || [];
    list.push(snapshot);
    snapshotsByKey.set(key, list);
  }

  const snapshotIds = (snapshots || []).map((row: any) => Number(row.id)).filter((id: number) => Number.isFinite(id) && id > 0);
  const levelsBySnapshot = new Map<number, MarketBookLevel[]>();
  if (snapshotIds.length) {
    const placeholders = snapshotIds.map(() => "?").join(", ");
    const levels = await db.all(
      `SELECT snapshot_id, side, price, qty
       FROM market_book_levels
       WHERE snapshot_id IN (${placeholders})
       ORDER BY side ASC, price ASC`,
      snapshotIds
    );
    for (const level of levels || []) {
      const snapshotId = Number(level.snapshot_id);
      const list = levelsBySnapshot.get(snapshotId) || [];
      list.push({
        side: level.side === "bid" ? "bid" : "ask",
        price: Number(level.price),
        qty: Number(level.qty)
      });
      levelsBySnapshot.set(snapshotId, list);
    }
  }

  const tradeCounts = await db.all(
    `SELECT source_key, category, object_name, COALESCE(variant, '') AS variant, trade_date, COUNT(*) AS trade_count
     FROM market_trades
     WHERE ${sourceKey ? "source_key = ? AND " : ""}(${keys.map(() => "(category = ? AND object_name = ? AND COALESCE(variant, '') = ? AND trade_date = ?)").join(" OR ")})
     GROUP BY source_key, category, object_name, COALESCE(variant, ''), trade_date`,
    snapshotParams
  );
  const tradeCountByKey = new Map<string, number>();
  for (const row of tradeCounts || []) {
    tradeCountByKey.set(
      [
        String(row.source_key || "").trim(),
        bookTargetKey(
          String(row.category || "").trim(),
          String(row.object_name || "").trim(),
          String(row.variant || "").trim(),
          String(row.trade_date || "").slice(0, 10)
        )
      ].join("|"),
      Number(row.trade_count || 0)
    );
  }

  return records.map((record) => {
    const key = bookTargetKey(
      String(record.category || "").trim(),
      String(record.object_name || "").trim(),
      String(record.variant || "").trim(),
      String(record.date || "").slice(0, 10)
    );
    const candidates = snapshotsByKey.get(key) || [];
    const wantedSource = preferredBookSource(String(record.source || ""));
    const snapshot = candidates.find((item) => String(item.source_key || "") === wantedSource) || candidates[0];
    if (!snapshot) {
      return { ...record, book: null };
    }
    const levels = levelsBySnapshot.get(Number(snapshot.id)) || [];
    const snapshotSource = String(snapshot.source_key || "");
    const book: MarketBookSummary = {
      source_key: snapshotSource,
      flash_min_price: toNumberOrNull(snapshot.flash_min_price),
      flash_selling_qty: toIntOrNull(snapshot.flash_selling_qty),
      ask_qty: toIntOrNull(snapshot.ask_qty),
      bid_qty: toIntOrNull(snapshot.bid_qty),
      bid_price: toNumberOrNull(snapshot.bid_price),
      display_price: toNumberOrNull(snapshot.display_price),
      price_kind: String(snapshot.price_kind || record.price_kind || "avg_deal"),
      avg_deal_price: toNumberOrNull(snapshot.avg_deal_price),
      sweep_hint: Number(snapshot.sweep_hint || 0) === 1,
      trade_count: tradeCountByKey.get(`${snapshotSource}|${key}`) || 0,
      ask_levels: levels.filter((level) => level.side === "ask"),
      bid_levels: levels.filter((level) => level.side === "bid")
    };
    return { ...record, book };
  });
};

export const listMarketTrades = async (
  db: any,
  params: {
    category: string;
    object_name: string;
    variant?: string;
    date: string;
    page?: number;
    pageSize?: number;
    sourceKey?: string;
  }
) => {
  if (!(await marketBookTableExists(db))) {
    return { data: [] as MarketTradeRow[], pagination: { total: 0, page: 1, pageSize: 50, totalPages: 1 } };
  }
  const pageSize = Math.min(100, Math.max(10, Number(params.pageSize || 50) || 50));
  const requestedPage = Math.max(1, Number(params.page || 1) || 1);
  const variant = String(params.variant || "").trim();
  let sourceKey = String(params.sourceKey || "").trim();
  if (!sourceKey) {
    const sourceRows = await db.all(
      `SELECT source_key, COUNT(*) AS total
       FROM market_trades
       WHERE category = ? AND object_name = ? AND COALESCE(variant, '') = ? AND trade_date = ?
       GROUP BY source_key
       ORDER BY total DESC, source_key ASC`,
      [params.category, params.object_name, variant, params.date]
    );
    const keys = (sourceRows || []).map((row: any) => String(row.source_key || "")).filter(Boolean);
    sourceKey = keys.find((key: string) => key === "qiandao_popmart") || keys[0] || "qiandao_popmart";
  }
  const where = [
    "source_key = ?",
    "category = ?",
    "object_name = ?",
    "COALESCE(variant, '') = ?",
    "trade_date = ?"
  ];
  const values = [
    sourceKey,
    params.category,
    params.object_name,
    variant,
    params.date
  ];
  const countRow = await db.get(
    `SELECT COUNT(*) AS total FROM market_trades WHERE ${where.join(" AND ")}`,
    values
  );
  const total = Number(countRow?.total || 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const page = Math.min(requestedPage, totalPages);
  const rows = await db.all(
    `SELECT id, external_id, traded_at, trade_date, price, qty, buyer_account_id, seller_account_id
     FROM market_trades
     WHERE ${where.join(" AND ")}
     ORDER BY traded_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...values, pageSize, (page - 1) * pageSize]
  );
  return {
    data: (rows || []).map((row: any) => ({
      id: Number(row.id),
      external_id: String(row.external_id || ""),
      traded_at: String(row.traded_at || ""),
      trade_date: String(row.trade_date || ""),
      price: Number(row.price),
      qty: Number(row.qty),
      buyer_account_id: row.buyer_account_id ? String(row.buyer_account_id) : null,
      seller_account_id: row.seller_account_id ? String(row.seller_account_id) : null
    })),
    pagination: { total, page, pageSize, totalPages }
  };
};
