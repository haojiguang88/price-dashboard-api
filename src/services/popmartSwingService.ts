/**
 * 泡泡玛特波段判断（独立于其他品类的弹性算法）。
 *
 * 用户口径（2026-12-23）：
 * - 天天能买的，再便宜也不进，因为不知道官方会砸到什么价。
 * - 有真实需求、很久没补货、价格到低位的，才分批建仓。
 * - MOKOKO 和福袋是另一种玩法，不套这条规则。
 *
 * 供给状态由人工标注，优先级高于价格曲线。
 */

export const POPMART_CATEGORY_NAME = '泡泡玛特';
export const POPMART_SWING_MODEL_VERSION = 'popmart-swing-v3';
export const POPMART_CURVE_TRADE_PREFIX = 'qiandao:curve365|';
export const POPMART_SWING_WINDOW_DAYS = 180;

const SELL_FEE_RATE = 0.03;
const MIN_WAVE_RATE = 8;
const MIN_WAVE_AMOUNT = 30;
const MIN_WEEKS = 12;
const LOW_POSITION_RATE = 35;
const HIGH_POSITION_RATE = 70;
const MAX_EXIT_GAP_RATE = 5;
const MIN_BID_QTY = 10;
const MAX_BOOK_AGE_DAYS = 7;
const SUPPLY_CONFIRM_VALID_DAYS = 30;
const KIND_SPLICE_JUMP_RATE = 15;
const KIND_SPLICE_MIN_POINTS = 3;
const STALE_DAYS = 7;

export const POPMART_SUPPLY_STATUSES = [
  'scarce_in_demand',
  'hyped_new',
  'over_restocked',
  'always_available',
  'sold_out',
  'separate_play'
] as const;

export type PopmartSupplyStatus = typeof POPMART_SUPPLY_STATUSES[number];

export const POPMART_SUPPLY_LABELS: Record<PopmartSupplyStatus, string> = {
  scarce_in_demand: '稀缺少补',
  hyped_new: '爆炒过待验证',
  over_restocked: '经常补/已补废',
  always_available: '随时能买',
  sold_out: '暂时没货',
  separate_play: '单独玩法(旧)'
};

const SUPPLY_REVIEW_STATUSES = new Set<PopmartSupplyStatus>([
  'scarce_in_demand',
  'sold_out',
  'hyped_new'
]);

export interface PopmartSupplyState {
  status: PopmartSupplyStatus | null;
  lucky_bag?: boolean;
  confirmed_at: string;
  note: string;
  scope: 'variant' | 'object';
}

export interface PopmartPricePoint {
  date: string;
  price: number;
  price_kind: string | null;
}

export interface PopmartBook {
  date: string;
  flash_min_price: number | null;
  flash_selling_qty: number | null;
  bid_price: number | null;
  bid_qty: number | null;
}

export type PopmartLowTrendStatus =
  | 'insufficient'
  | 'lower_lows'
  | 'new_low_breakdown'
  | 'holding_or_rising'
  | 'mixed';

export interface PopmartLowTrend {
  status: PopmartLowTrendStatus;
  label: string;
  segment_lows: number[];
  segment_highs: number[];
  low_drop_rate: number | null;
  reclaimed_prior_low: boolean;
}

export type PopmartLiquidityTier = 'cold' | 'thin' | 'hot' | 'active' | 'unknown';

export interface PopmartTradeLiquidity {
  tier: PopmartLiquidityTier;
  label: string;
  qty_30d: number;
  daily_qty_30d: number;
  daily_qty_90d: number;
  volume_ratio_30_90: number | null;
  daily_turnover_30d: number;
  active_trade_days_30d: number;
}

export interface PopmartLatestTradeRange {
  date: string;
  p10: number;
  p50: number;
  p90: number;
  qty: number;
  snapshot_vs_p50_rate: number | null;
  snapshot_outside_p10_p90: boolean;
}

export interface PopmartSwingAssessment {
  strategy_tag: string;
  strategy_hint: string;
  position_rate: number;
  wave_rate: number;
  wave_amount: number;
  wave_low: { date: string; price: number } | null;
  wave_high: { date: string; price: number } | null;
  wave_passed: boolean;
  week_count: number;
  stage: string;
  exit_gap_rate: number | null;
  bid_price: number | null;
  bid_qty: number | null;
  supply_status: PopmartSupplyStatus | null;
  supply_label: string;
  supply_confirmed_at: string | null;
  supply_note: string;
  supply_expired: boolean;
  supply_lucky_bag: boolean;
  low_trend_status: PopmartLowTrendStatus;
  low_trend_label: string;
  segment_lows: number[];
  segment_highs: number[];
  low_drop_rate: number | null;
  liquidity_tier: PopmartLiquidityTier;
  liquidity_label: string;
  qty_30d: number;
  daily_qty_30d: number;
  daily_qty_90d: number;
  volume_ratio_30_90: number | null;
  daily_turnover_30d: number;
  active_trade_days_30d: number;
  volume_shrinking: boolean;
  latest_trade_range: PopmartLatestTradeRange | null;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const toMs = (date: string) => Date.parse(`${date.slice(0, 10)}T00:00:00.000Z`);
const diffDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY_MS);

const weekStart = (date: string) => {
  const ms = toMs(date);
  const weekday = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - weekday * DAY_MS).toISOString().slice(0, 10);
};

const isFlash = (point: PopmartPricePoint) => point.price_kind === 'flash_min';

/** 手工补的价没有自己的口径，跟着前一条走；开头就是手工价时跟后一条。 */
export const inheritManualKind = (points: PopmartPricePoint[]) => {
  let kind = points.find(point => point.price_kind !== 'manual')?.price_kind ?? null;
  return points.map(point => {
    if (point.price_kind !== 'manual') {
      kind = point.price_kind;
      return point;
    }
    return { ...point, price_kind: kind };
  });
};

/**
 * 成交均价和闪购底价接在一起时若断层过大，只保留断层之后的数据。
 * 新口径至少连续 3 条才算真的换了；夹在中间的一两条不算，避免把真实急跌误当断层。
 */
export const dropBeforeKindSplice = (points: PopmartPricePoint[]) => {
  const runs: Array<{ start: number; end: number }> = [];
  points.forEach((point, i) => {
    const last = runs[runs.length - 1];
    if (last && isFlash(points[last.start]) === isFlash(point)) last.end = i + 1;
    else runs.push({ start: i, end: i + 1 });
  });
  const steady = runs.filter(run => run.end - run.start >= KIND_SPLICE_MIN_POINTS);
  let start = 0;
  for (let i = 1; i < steady.length; i++) {
    const before = steady[i - 1];
    const after = steady[i];
    if (isFlash(points[before.start]) === isFlash(points[after.start])) continue;
    const beforePrice = median(points.slice(before.end - KIND_SPLICE_MIN_POINTS, before.end).map(point => point.price));
    const afterPrice = median(points.slice(after.start, after.start + KIND_SPLICE_MIN_POINTS).map(point => point.price));
    if (Math.abs(afterPrice / beforePrice - 1) * 100 >= KIND_SPLICE_JUMP_RATE) start = after.start;
  }
  return points.slice(start);
};

export interface WeekPoint { date: string; price: number }

const LOW_TREND_LABELS: Record<PopmartLowTrendStatus, string> = {
  insufficient: '样本不足',
  lower_lows: '低点逐级下移',
  new_low_breakdown: '破前低转弱',
  holding_or_rising: '低点守住/抬高',
  mixed: '低点震荡'
};

const LIQUIDITY_LABELS: Record<PopmartLiquidityTier, string> = {
  cold: '冷门低量',
  thin: '偏低',
  hot: '高换手',
  active: '活跃',
  unknown: '未知'
};

const UNKNOWN_LIQUIDITY: PopmartTradeLiquidity = {
  tier: 'unknown',
  label: LIQUIDITY_LABELS.unknown,
  qty_30d: 0,
  daily_qty_30d: 0,
  daily_qty_90d: 0,
  volume_ratio_30_90: null,
  daily_turnover_30d: 0,
  active_trade_days_30d: 0
};

/** 近 18 周拆成三段，看低点是不是在往下挪。 */
export const analyzePopmartLowTrend = (weeks: WeekPoint[], currentPrice: number): PopmartLowTrend => {
  const recent = weeks.slice(-18);
  if (recent.length < 12) {
    return {
      status: 'insufficient',
      label: LOW_TREND_LABELS.insufficient,
      segment_lows: [],
      segment_highs: [],
      low_drop_rate: null,
      reclaimed_prior_low: false
    };
  }
  const n = recent.length;
  const s1 = recent.slice(0, Math.floor(n / 3));
  const s2 = recent.slice(Math.floor(n / 3), Math.floor((2 * n) / 3));
  const s3 = recent.slice(Math.floor((2 * n) / 3));
  const lows = [s1, s2, s3].map(segment => Math.min(...segment.map(week => week.price)));
  const highs = [s1, s2, s3].map(segment => Math.max(...segment.map(week => week.price)));
  const [l1, l2, l3] = lows;
  const [h1, , h3] = highs;
  let status: PopmartLowTrendStatus = 'mixed';
  if (l2 < l1 * 0.97 && l3 < l2 * 0.97) status = 'lower_lows';
  else if (l3 < l2 * 0.95 && l3 < l1 * 0.92 && h3 < h1 * 0.95) status = 'new_low_breakdown';
  else if (l3 >= l2 * 0.98 && l2 >= l1 * 0.98 && l3 >= l1 * 0.98) status = 'holding_or_rising';
  return {
    status,
    label: LOW_TREND_LABELS[status],
    segment_lows: lows,
    segment_highs: highs,
    low_drop_rate: l1 > 0 ? ((l3 - l1) / l1) * 100 : null,
    reclaimed_prior_low: currentPrice >= l2
  };
};

export const classifyPopmartLiquidity = (input: {
  daily_qty_30d: number;
  daily_turnover_30d: number;
  volume_ratio_30_90: number | null;
}): { tier: Exclude<PopmartLiquidityTier, 'unknown'>; label: string } => {
  const dailyQty = input.daily_qty_30d;
  const turnover = input.daily_turnover_30d;
  let tier: Exclude<PopmartLiquidityTier, 'unknown'> = 'active';
  if (dailyQty < 5 || (dailyQty < 10 && turnover < 3000)) tier = 'cold';
  else if (dailyQty < 15) tier = 'thin';
  else if (dailyQty >= 50) tier = 'hot';
  return { tier, label: LIQUIDITY_LABELS[tier] };
};

const formatDailyQty = (value: number) => (Math.round(value * 10) / 10).toFixed(1);
const formatYuan = (value: number) => (
  value >= 10000
    ? `¥${(value / 10000).toFixed(1)}万`
    : `¥${Math.round(value).toLocaleString('zh-CN')}`
);
const formatRatio = (value: number | null) => (value === null ? '-' : value.toFixed(2));
const formatPrice = (value: number) => `¥${Math.round(value)}`;

const withSnapshotRange = (
  range: Omit<PopmartLatestTradeRange, 'snapshot_vs_p50_rate' | 'snapshot_outside_p10_p90'> | PopmartLatestTradeRange | null,
  currentPrice: number
): PopmartLatestTradeRange | null => {
  if (!range) return null;
  return {
    date: range.date,
    p10: range.p10,
    p50: range.p50,
    p90: range.p90,
    qty: range.qty,
    snapshot_vs_p50_rate: currentPrice > 0 && range.p50 > 0
      ? ((currentPrice - range.p50) / range.p50) * 100
      : null,
    snapshot_outside_p10_p90: currentPrice > 0 && (currentPrice < range.p10 || currentPrice > range.p90)
  };
};

const appendMarketContext = (
  hint: string,
  tag: string,
  liquidity: PopmartTradeLiquidity | null,
  latestTradeRange: PopmartLatestTradeRange | null
) => {
  if (tag === '随时能买不进' || tag === '样本待积累') return hint;
  const parts = [hint.trim()];
  if (liquidity && liquidity.tier !== 'unknown') {
    if (tag === '低位偏冷门') {
      parts.push(`量比 ${formatRatio(liquidity.volume_ratio_30_90)}`);
    } else {
      parts.push(
        `近30日均成交 ${formatDailyQty(liquidity.daily_qty_30d)} 件/天（日额 ${formatYuan(liquidity.daily_turnover_30d)}，量比 ${formatRatio(liquidity.volume_ratio_30_90)}）`
      );
    }
  }
  if (
    latestTradeRange
    && (
      latestTradeRange.snapshot_outside_p10_p90
      || (latestTradeRange.snapshot_vs_p50_rate !== null && Math.abs(latestTradeRange.snapshot_vs_p50_rate) >= 5)
    )
  ) {
    parts.push(
      `最新成交主流区间 ${formatPrice(latestTradeRange.p10)}~${formatPrice(latestTradeRange.p90)}（中位 ${formatPrice(latestTradeRange.p50)}，共 ${latestTradeRange.qty} 件）`
    );
  }
  return parts.filter(Boolean).join(' ');
};

/** 每周取中位价，滤掉单日尖刺；minDays 用于要求价格至少站住几天。 */
export const toWeeklyMedians = (points: PopmartPricePoint[], minDays = 1): WeekPoint[] => {
  const weeks = new Map<string, PopmartPricePoint[]>();
  points.forEach(point => {
    const key = weekStart(point.date);
    weeks.set(key, [...(weeks.get(key) || []), point]);
  });
  return Array.from(weeks.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .filter(([, items]) => items.length >= minDays)
    .map(([date, items]) => {
      const flash = items.filter(isFlash);
      return { date, price: median((flash.length >= 2 ? flash : items).map(item => item.price)) };
    });
};

/** 必须先低后高，卖出扣费；最高价减最低价不算。 */
export const findBestWave = (weeks: WeekPoint[]) => {
  let low: WeekPoint | null = null;
  let best: { rate: number; amount: number; low: WeekPoint; high: WeekPoint } | null = null;
  weeks.forEach(week => {
    if (!low || week.price < low.price) low = week;
    const amount = week.price * (1 - SELL_FEE_RATE) - low.price;
    const rate = (amount / low.price) * 100;
    if (!best || rate > best.rate) best = { rate, amount, low, high: week };
  });
  return best as { rate: number; amount: number; low: WeekPoint; high: WeekPoint } | null;
};

const isMonthlyDowntrend = (points: PopmartPricePoint[]) => {
  const months = new Map<string, number[]>();
  points.forEach(point => {
    const key = point.date.slice(0, 7);
    months.set(key, [...(months.get(key) || []), point.price]);
  });
  const recent = Array.from(months.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-4)
    .map(([, prices]) => median(prices));
  return recent.length === 4
    && [0, 1, 2].every(i => recent[i + 1] < recent[i] * 0.995)
    && recent[3] <= recent[0] * 0.85;
};

const isBrokenPlatform = (weeks: WeekPoint[], currentPrice: number) => {
  const platform = weeks.slice(-17, -5).map(week => week.price);
  if (platform.length === 0) return false;
  const lowest = Math.min(...weeks.map(week => week.price));
  return currentPrice <= median(platform) * 0.8 && currentPrice < lowest * 1.08;
};

export const assessPopmartSwing = ({
  points,
  book,
  supply,
  asOfDate,
  priceBaseFrom = null,
  liquidity = null,
  latestTradeRange = null
}: {
  points: PopmartPricePoint[];
  book: PopmartBook | null;
  supply: PopmartSupplyState | null;
  asOfDate: string;
  /** 人工标注的起算日：首发货少炒上去的高价不可重复，不能当浪，也不能当位置参照。 */
  priceBaseFrom?: string | null;
  liquidity?: PopmartTradeLiquidity | null;
  latestTradeRange?: PopmartLatestTradeRange | null;
}): PopmartSwingAssessment => {
  const windowPoints = inheritManualKind(points
    .filter(point => point.price > 0
      && (!priceBaseFrom || point.date >= priceBaseFrom)
      && diffDays(point.date, asOfDate) < POPMART_SWING_WINDOW_DAYS
      && diffDays(point.date, asOfDate) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date)));
  const usable = dropBeforeKindSplice(windowPoints);
  const spliced = usable.length < windowPoints.length;
  const weeks = toWeeklyMedians(usable);
  const latest = usable[usable.length - 1];
  const currentPrice = latest?.price ?? 0;

  // 两种口径分开找波段，避免把口径切换当成涨跌。
  const waves = [usable.filter(isFlash), usable.filter(point => !isFlash(point))]
    .map(segment => findBestWave(toWeeklyMedians(segment, 2)))
    .filter((wave): wave is NonNullable<typeof wave> => Boolean(wave));
  const wave = waves.sort((a, b) => b.rate - a.rate)[0] || null;
  const wavePassed = Boolean(wave && wave.rate >= MIN_WAVE_RATE && wave.amount >= MIN_WAVE_AMOUNT);

  const weekPrices = weeks.map(week => week.price);
  const low = weekPrices.length > 0 ? Math.min(...weekPrices) : 0;
  const high = weekPrices.length > 0 ? Math.max(...weekPrices) : 0;
  const positionRate = high > low
    ? Math.max(0, Math.min(100, ((currentPrice - low) / (high - low)) * 100))
    : 50;

  const recent = weekPrices.slice(-4);
  const recent3 = recent.slice(-3);
  const stable = recent.length === 4
    && Math.max(...recent3) / Math.min(...recent3) - 1 <= 0.05
    && recent[3] >= recent[1] * 0.98;
  const declining = isMonthlyDowntrend(usable) || isBrokenPlatform(weeks, currentPrice);
  const lowTrend = analyzePopmartLowTrend(weeks, currentPrice);
  const isLowerLowDowntrend = (lowTrend.status === 'lower_lows' || lowTrend.status === 'new_low_breakdown')
    && !lowTrend.reclaimed_prior_low;
  const tradeRange = withSnapshotRange(latestTradeRange, currentPrice);
  const liquidityState = liquidity ?? UNKNOWN_LIQUIDITY;

  const bookFresh = Boolean(book && Math.abs(diffDays(book.date, asOfDate)) <= MAX_BOOK_AGE_DAYS);
  const bidPrice = bookFresh ? book?.bid_price ?? null : null;
  const bidQty = bookFresh ? book?.bid_qty ?? null : null;
  const exitGapRate = bidPrice && book?.flash_min_price
    ? (1 - bidPrice / book.flash_min_price) * 100
    : null;
  const exitPassed = exitGapRate !== null
    && exitGapRate <= MAX_EXIT_GAP_RATE
    && (bidQty || 0) >= MIN_BID_QTY;

  const supplyAge = supply ? diffDays(supply.confirmed_at, asOfDate) : 0;
  const supplyExpired = Boolean(
    supply?.status
    && SUPPLY_REVIEW_STATUSES.has(supply.status)
    && supplyAge > SUPPLY_CONFIRM_VALID_DAYS
  );
  const volumeShrinking = liquidityState.tier !== 'unknown'
    && liquidityState.volume_ratio_30_90 !== null
    && liquidityState.volume_ratio_30_90 < 0.5;

  let stage = '震荡';
  if (weeks.length < MIN_WEEKS) stage = '样本不足';
  else if (declining || isLowerLowDowntrend) stage = '下行';
  else if (positionRate >= HIGH_POSITION_RATE) stage = '高位';
  else if (!stable) stage = '未企稳';
  else if (positionRate < LOW_POSITION_RATE) stage = '低位企稳';
  else stage = '中位';

  const supplyLabel = supply?.status
    ? POPMART_SUPPLY_LABELS[supply.status]
    : (supply?.lucky_bag ? '福袋驱动' : '未标');
  const supplyText = supply
    ? `供给：${supplyLabel}（${supply.confirmed_at} 确认）。`
    : '供给状态还没标。';
  const waveText = wave
    ? `${priceBaseFrom ? `首发炒高的价格不算，从 ${priceBaseFrom} 起最大一波` : '近 180 天最大一波'} ¥${wave.low.price.toFixed(0)}→¥${wave.high.price.toFixed(0)}，扣 3% 后 ${wave.rate.toFixed(1)}%。`
    : '';
  const exitText = exitGapRate === null
    ? '没有近期求购价。'
    : `求购 ¥${bidPrice} × ${bidQty}，比闪购低 ${exitGapRate.toFixed(1)}%。`;

  const decide = (): { tag: string; hint: string } => {
    if (supply?.status === 'always_available') {
      return {
        tag: '随时能买不进',
        hint: `官方随时能买，再便宜也不进，不知道后面会砸到什么价。${supplyText}停补后再重新看。`
      };
    }
    if (supply?.status === 'over_restocked') {
      return {
        tag: '补货玩废不进',
        hint: `官方经常补或已被补废，不按波段抄底。${supplyText}${waveText}`
      };
    }
    if (supply?.lucky_bag) {
      return {
        tag: '福袋生态',
        hint: `福袋驱动生态，不套常规补货规则。${supply.status ? supplyText : ''}${supply.note ? `${supply.note} ` : ''}${waveText}`
      };
    }
    if (supply?.status === 'separate_play') {
      return {
        tag: '单独玩法',
        hint: `${supply.note || '不套用泡泡玛特通用波段规则。'} ${waveText}`
      };
    }
    if (!latest || diffDays(latest.date, asOfDate) > STALE_DAYS) {
      return { tag: '样本待积累', hint: `最新价格停在 ${latest?.date || '未知'}，先补价格。` };
    }
    if (weeks.length < MIN_WEEKS) {
      return {
        tag: '样本待积累',
        hint: `${spliced ? '价格口径中途换过且断层过大，只能用换口径之后的数据。' : ''}目前只有 ${weeks.length} 周价格，至少要 ${MIN_WEEKS} 周。${supplyText}`
      };
    }
    if (!wavePassed) {
      return declining || isLowerLowDowntrend
        ? { tag: '单边阴跌排后', hint: `一路往下，没有像样的反弹，不碰。${waveText}` }
        : { tag: '低优先级', hint: `浪不够大，扣费后达不到 ¥${MIN_WAVE_AMOUNT} 且 ${MIN_WAVE_RATE}%。${waveText}` };
    }
    if (positionRate >= HIGH_POSITION_RATE && !declining && !isLowerLowDowntrend) {
      return { tag: '高弹性高位兑现', hint: `有浪，但现在在高位，有货分批兑现，新货不追。${waveText}` };
    }
    if (isLowerLowDowntrend) {
      const [l1, l2, l3] = lowTrend.segment_lows;
      const dropText = lowTrend.low_drop_rate === null
        ? ''
        : `，降 ${Math.abs(lowTrend.low_drop_rate).toFixed(1)}%`;
      const moveText = lowTrend.status === 'new_low_breakdown' ? '低点破前低转弱' : '低点持续下移';
      return {
        tag: '低点下移排后',
        hint: `${moveText}（${Math.round(l1)}→${Math.round(l2)}→${Math.round(l3)}${dropText}），历史数据显示低点下移后反弹概率大幅降低，先排后不接飞刀。${waveText}${supplyText}`
      };
    }
    if (supply?.status === 'hyped_new') {
      return {
        tag: '爆炒后观察',
        hint: `发售后被爆炒过、后续走势待验证，不进主力候选，先看去泡沫后的低点承接与二次波段。${waveText}${supplyText}`
      };
    }
    if (declining || !stable) {
      return { tag: '有浪等企稳', hint: `以前有过浪，但现在还没站稳，先等。${waveText}${supplyText}` };
    }
    if (positionRate >= LOW_POSITION_RATE) {
      return { tag: '高弹性中位等待', hint: `有浪，位置在中间，等回到低位。${waveText}${supplyText}` };
    }
    if (supply?.status === 'sold_out') {
      return {
        tag: '低位待确认补货',
        hint: `低位企稳，但只是暂时没货，还不能当成很久没补。${supplyText}${waveText}`
      };
    }
    if (!supply || supplyExpired) {
      return {
        tag: '低位待确认补货',
        hint: `低位企稳，先去官方确认是不是随便买。${supplyText}${waveText}`
      };
    }
    if (!exitPassed) {
      return { tag: '低位接不住', hint: exitGapRate === null
        ? '低位企稳，但没有近期求购价，先看一眼有没有人收。'
        : `低位企稳，但求购太薄或差价太大，怕出不掉。${exitText}` };
    }
    if (liquidity?.tier === 'cold') {
      return {
        tag: '低位偏冷门',
        hint: `低位企稳且有求购，但近 30 天日均仅 ${formatDailyQty(liquidity.daily_qty_30d)} 件（日额 ${formatYuan(liquidity.daily_turnover_30d)}），流动性偏低、出货慢，不按主力候选进场。`
      };
    }
    return {
      tag: '高弹性低位候选',
      hint: `有需求、补得少、低位企稳，可以按计划分批建仓。${waveText}${exitText}${supplyText}`
    };
  };

  const decision = decide();
  return {
    strategy_tag: decision.tag,
    strategy_hint: appendMarketContext(decision.hint, decision.tag, liquidity, tradeRange),
    position_rate: positionRate,
    wave_rate: wave?.rate ?? 0,
    wave_amount: wave?.amount ?? 0,
    wave_low: wave?.low ?? null,
    wave_high: wave?.high ?? null,
    wave_passed: wavePassed,
    week_count: weeks.length,
    stage,
    exit_gap_rate: exitGapRate,
    bid_price: bidPrice,
    bid_qty: bidQty,
    supply_status: supply?.status ?? null,
    supply_label: supplyLabel,
    supply_confirmed_at: supply?.confirmed_at ?? null,
    supply_note: supply?.note ?? '',
    supply_expired: supplyExpired,
    supply_lucky_bag: Boolean(supply?.lucky_bag),
    low_trend_status: lowTrend.status,
    low_trend_label: lowTrend.label,
    segment_lows: lowTrend.segment_lows,
    segment_highs: lowTrend.segment_highs,
    low_drop_rate: lowTrend.low_drop_rate,
    liquidity_tier: liquidityState.tier,
    liquidity_label: liquidityState.label,
    qty_30d: liquidityState.qty_30d,
    daily_qty_30d: liquidityState.daily_qty_30d,
    daily_qty_90d: liquidityState.daily_qty_90d,
    volume_ratio_30_90: liquidityState.volume_ratio_30_90,
    daily_turnover_30d: liquidityState.daily_turnover_30d,
    active_trade_days_30d: liquidityState.active_trade_days_30d,
    volume_shrinking: volumeShrinking,
    latest_trade_range: tradeRange
  };
};

const targetKey = (objectName: string, variantName: string) => `${objectName}|${variantName}`;

const parseExtra = (value: unknown): Record<string, any> => {
  try {
    const parsed = JSON.parse(String(value || '{}'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

export const isPopmartSupplyStatus = (value: unknown): value is PopmartSupplyStatus => (
  (POPMART_SUPPLY_STATUSES as readonly string[]).includes(String(value))
);

const shiftDate = (date: string, deltaDays: number) => (
  new Date(toMs(date) + deltaDays * DAY_MS).toISOString().slice(0, 10)
);

const marketTradesTableExists = async (db: any) => {
  const row = await db.get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'market_trades'"
  );
  return Boolean(row);
};

const weightedPercentile = (samples: Array<{ price: number; qty: number }>, percentile: number) => {
  const sorted = [...samples].sort((a, b) => a.price - b.price);
  const total = sorted.reduce((sum, item) => sum + item.qty, 0);
  if (total <= 0) return 0;
  const target = total * percentile;
  let acc = 0;
  for (const item of sorted) {
    acc += item.qty;
    if (acc >= target) return item.price;
  }
  return sorted[sorted.length - 1].price;
};

const buildLiquidityFromTotals = (row: {
  qty_30d?: number;
  turnover_30d?: number;
  active_days_30d?: number;
  qty_90d?: number;
}): PopmartTradeLiquidity => {
  const qty30 = Number(row.qty_30d) || 0;
  const qty90 = Number(row.qty_90d) || 0;
  const turnover30 = Number(row.turnover_30d) || 0;
  const dailyQty30 = qty30 / 30;
  const dailyQty90 = qty90 / 90;
  const ratio = dailyQty90 > 0 ? dailyQty30 / dailyQty90 : null;
  const classified = classifyPopmartLiquidity({
    daily_qty_30d: dailyQty30,
    daily_turnover_30d: turnover30 / 30,
    volume_ratio_30_90: ratio
  });
  return {
    tier: classified.tier,
    label: classified.label,
    qty_30d: qty30,
    daily_qty_30d: dailyQty30,
    daily_qty_90d: dailyQty90,
    volume_ratio_30_90: ratio,
    daily_turnover_30d: turnover30 / 30,
    active_trade_days_30d: Number(row.active_days_30d) || 0
  };
};

const loadPopmartTradeContext = async (db: any, asOfDate: string) => {
  const liquidity = new Map<string, PopmartTradeLiquidity>();
  const ranges = new Map<string, PopmartLatestTradeRange>();
  if (!(await marketTradesTableExists(db))) {
    return { categoryHasRecentTrades: false, liquidity, ranges };
  }
  const start30 = shiftDate(asOfDate, -29);
  const start90 = shiftDate(asOfDate, -89);
  const start7 = shiftDate(asOfDate, -6);
  const recent = await db.get(
    `SELECT 1 AS ok FROM market_trades
      WHERE category = ? AND trade_date >= ? AND trade_date <= ?
      LIMIT 1`,
    [POPMART_CATEGORY_NAME, start7, asOfDate]
  );
  const categoryHasRecentTrades = Boolean(recent);
  if (!categoryHasRecentTrades) {
    return { categoryHasRecentTrades, liquidity, ranges };
  }

  const volumeRows = await db.all(
    `WITH daily AS (
       SELECT object_name, COALESCE(variant, '') AS variant_name, trade_date,
         SUM(CASE WHEN external_id NOT LIKE 'qiandao:curve365|%' THEN 1 ELSE 0 END) AS real_cnt,
         SUM(CASE WHEN external_id NOT LIKE 'qiandao:curve365|%' THEN MAX(COALESCE(qty, 1), 1) ELSE 0 END) AS real_qty,
         SUM(CASE WHEN external_id NOT LIKE 'qiandao:curve365|%' THEN price ELSE 0 END) AS real_amt,
         SUM(CASE WHEN external_id LIKE 'qiandao:curve365|%' THEN MAX(COALESCE(qty, 1), 1) ELSE 0 END) AS curve_qty,
         SUM(CASE WHEN external_id LIKE 'qiandao:curve365|%' THEN price * MAX(COALESCE(qty, 1), 1) ELSE 0 END) AS curve_amt
       FROM market_trades
       WHERE category = ? AND trade_date >= ? AND trade_date <= ? AND price > 0
       GROUP BY object_name, COALESCE(variant, ''), trade_date
     )
     SELECT object_name, variant_name,
       SUM(CASE WHEN trade_date >= ? THEN (CASE WHEN real_cnt > 0 THEN real_qty ELSE curve_qty END) ELSE 0 END) AS qty_30d,
       SUM(CASE WHEN trade_date >= ? THEN (CASE WHEN real_cnt > 0 THEN real_amt ELSE curve_amt END) ELSE 0 END) AS turnover_30d,
       SUM(CASE WHEN trade_date >= ? AND (CASE WHEN real_cnt > 0 THEN real_qty ELSE curve_qty END) > 0 THEN 1 ELSE 0 END) AS active_days_30d,
       SUM(CASE WHEN real_cnt > 0 THEN real_qty ELSE curve_qty END) AS qty_90d
     FROM daily
     GROUP BY object_name, variant_name`,
    [POPMART_CATEGORY_NAME, start90, asOfDate, start30, start30, start30]
  );
  volumeRows.forEach((row: any) => {
    liquidity.set(targetKey(row.object_name, row.variant_name), buildLiquidityFromTotals(row));
  });

  const latestTradeRows = await db.all(
    `WITH latest_day AS (
       SELECT object_name, COALESCE(variant, '') AS variant_name, MAX(trade_date) AS trade_date
       FROM market_trades
       WHERE category = ? AND trade_date >= ? AND trade_date <= ?
         AND price > 0 AND external_id NOT LIKE 'qiandao:curve365|%'
       GROUP BY object_name, COALESCE(variant, '')
     )
     SELECT mt.object_name, COALESCE(mt.variant, '') AS variant_name, mt.trade_date, mt.price, mt.qty
     FROM market_trades mt
     JOIN latest_day ld
       ON ld.object_name = mt.object_name
      AND ld.variant_name = COALESCE(mt.variant, '')
      AND ld.trade_date = mt.trade_date
     WHERE mt.category = ? AND mt.price > 0 AND mt.external_id NOT LIKE 'qiandao:curve365|%'`,
    [POPMART_CATEGORY_NAME, start7, asOfDate, POPMART_CATEGORY_NAME]
  );
  const samplesBySku = new Map<string, { date: string; samples: Array<{ price: number; qty: number }> }>();
  latestTradeRows.forEach((row: any) => {
    const qty = Math.max(Number(row.qty) || 1, 1);
    const price = Number(row.price);
    const unitPrice = price / qty;
    if (!(unitPrice > 0)) return;
    const key = targetKey(row.object_name, row.variant_name);
    const date = String(row.trade_date).slice(0, 10);
    if (!samplesBySku.has(key)) samplesBySku.set(key, { date, samples: [] });
    samplesBySku.get(key)!.samples.push({ price: unitPrice, qty });
  });
  samplesBySku.forEach((bucket, key) => {
    const qty = bucket.samples.reduce((sum, sample) => sum + sample.qty, 0);
    if (qty <= 0) return;
    ranges.set(key, {
      date: bucket.date,
      p10: weightedPercentile(bucket.samples, 0.1),
      p50: weightedPercentile(bucket.samples, 0.5),
      p90: weightedPercentile(bucket.samples, 0.9),
      qty,
      snapshot_vs_p50_rate: null,
      snapshot_outside_p10_p90: false
    });
  });
  return { categoryHasRecentTrades, liquidity, ranges };
};

export const loadPopmartAssessments = async (
  db: any,
  asOfDate: string
): Promise<Map<string, PopmartSwingAssessment>> => {
  const result = new Map<string, PopmartSwingAssessment>();
  if (!asOfDate) return result;
  const startDate = new Date(toMs(asOfDate) - (POPMART_SWING_WINDOW_DAYS - 1) * DAY_MS)
    .toISOString()
    .slice(0, 10);

  const priceRows = await db.all(
    `SELECT object_name, COALESCE(variant, '') AS variant_name, date, price, price_kind
       FROM price_records
      WHERE category = ? AND date >= ? AND date <= ?
      ORDER BY date ASC, created_at ASC, id ASC`,
    [POPMART_CATEGORY_NAME, startDate, asOfDate]
  );
  const series = new Map<string, Map<string, PopmartPricePoint>>();
  priceRows.forEach((row: any) => {
    const key = targetKey(row.object_name, row.variant_name);
    if (!series.has(key)) series.set(key, new Map());
    // 同一天保留最后一条
    series.get(key)?.set(row.date, {
      date: row.date,
      price: Number(row.price),
      price_kind: row.price_kind || null
    });
  });

  // 线上傍晚先同步求购、深夜才采闪购，只取两个价都有的最近一天。
  const bookRows = await db.all(
    `SELECT object_name, variant AS variant_name, date, flash_min_price, flash_selling_qty, bid_price, bid_qty
       FROM market_book_snapshots
      WHERE category = ? AND date <= ? AND bid_price IS NOT NULL AND flash_min_price IS NOT NULL
      ORDER BY date ASC, captured_at ASC, id ASC`,
    [POPMART_CATEGORY_NAME, asOfDate]
  );
  const books = new Map<string, PopmartBook>();
  bookRows.forEach((row: any) => books.set(targetKey(row.object_name, row.variant_name), row));

  const profileRows = await db.all(
    `SELECT COALESCE(object_name, '') AS object_name, COALESCE(variant_name, '') AS variant_name, extra_json
       FROM category_profiles
      WHERE category_name = ? AND COALESCE(is_deleted, 0) = 0 AND status = 'active'
        AND COALESCE(object_name, '') <> ''`,
    [POPMART_CATEGORY_NAME]
  );
  const supplies = new Map<string, PopmartSupplyState>();
  const priceBases = new Map<string, string>();
  profileRows.forEach((row: any) => {
    const extra = parseExtra(row.extra_json);
    if (row.variant_name && /^\d{4}-\d{2}-\d{2}$/.test(String(extra.price_base_from || ''))) {
      priceBases.set(targetKey(row.object_name, row.variant_name), extra.price_base_from);
    }
    const state = extra.supply_state;
    if (!state) return;
    const status = isPopmartSupplyStatus(state.status) ? state.status : null;
    const luckyBag = Boolean(state.lucky_bag);
    if (!status && !luckyBag) return;
    supplies.set(targetKey(row.object_name, row.variant_name), {
      status,
      lucky_bag: luckyBag,
      confirmed_at: String(state.confirmed_at || '').slice(0, 10),
      note: String(state.note || ''),
      scope: row.variant_name ? 'variant' : 'object'
    });
  });

  const tradeContext = await loadPopmartTradeContext(db, asOfDate);
  series.forEach((days, key) => {
    const objectName = key.slice(0, key.indexOf('|'));
    const liquidity = tradeContext.categoryHasRecentTrades
      ? (tradeContext.liquidity.get(key) || buildLiquidityFromTotals({}))
      : UNKNOWN_LIQUIDITY;
    result.set(key, assessPopmartSwing({
      points: Array.from(days.values()),
      book: books.get(key) || null,
      supply: supplies.get(key) || supplies.get(targetKey(objectName, '')) || null,
      asOfDate,
      priceBaseFrom: priceBases.get(key) || null,
      liquidity,
      latestTradeRange: tradeContext.ranges.get(key) || null
    }));
  });
  return result;
};

/** 只改画像 extra_json 里的 supply_state，不动画像正文。status 与 lucky_bag 都空时清除标注。 */
export const savePopmartSupplyState = async (
  db: any,
  input: {
    object_name: string;
    variant_name: string;
    status: PopmartSupplyStatus | null;
    lucky_bag?: boolean;
    note?: string;
    confirmed_at: string;
  }
) => {
  const category = await db.get('SELECT id FROM categories WHERE name = ?', [POPMART_CATEGORY_NAME]);
  const existing = await db.get(
    `SELECT id, extra_json FROM category_profiles
      WHERE category_name = ? AND COALESCE(object_name, '') = ? AND COALESCE(variant_name, '') = ?
        AND COALESCE(is_deleted, 0) = 0
      ORDER BY id LIMIT 1`,
    [POPMART_CATEGORY_NAME, input.object_name, input.variant_name]
  );
  const extra = parseExtra(existing?.extra_json);
  const nextLuckyBag = input.lucky_bag === undefined
    ? Boolean(extra.supply_state?.lucky_bag)
    : Boolean(input.lucky_bag);
  if (input.status || nextLuckyBag) {
    // 没传备注时：状态没变就沿用原备注，状态变了旧备注不再适用
    const note = input.note
      ?? (extra.supply_state?.status === input.status ? String(extra.supply_state?.note || '') : '');
    extra.supply_state = {
      status: input.status,
      lucky_bag: nextLuckyBag,
      confirmed_at: input.confirmed_at,
      note
    };
  } else {
    delete extra.supply_state;
  }
  const now = new Date().toISOString();
  if (existing) {
    await db.run('UPDATE category_profiles SET extra_json = ?, updated_at = ? WHERE id = ?', [
      JSON.stringify(extra), now, existing.id
    ]);
    return Number(existing.id);
  }
  if (!input.status && !nextLuckyBag) return null;
  const inserted = await db.run(
    `INSERT INTO category_profiles
      (category_id, category_name, object_name, variant_name, extra_json, status, note, is_deleted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, 0, ?, ?)`,
    [
      category?.id ?? null, POPMART_CATEGORY_NAME, input.object_name, input.variant_name,
      JSON.stringify(extra), '由波动性分析的供给标注创建', now, now
    ]
  );
  return Number(inserted.lastID);
};
