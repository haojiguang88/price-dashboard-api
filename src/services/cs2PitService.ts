import { YOUPIN_CS2_CATEGORY_NAME, type Cs2SupplyStatus } from '../constants/youpinCs2Catalog';
import {
  buildCs2SupplyInfoForTarget,
  loadCs2SupplyMap,
  resolveCs2Supply,
  type Cs2SupplyInfo
} from './cs2SupplyService';

export const CS2_PIT_MODEL_VERSION = 'cs2-pit-v1';
export const CS2_PIT_WINDOW_DAYS = 365;
export const CS2_STALE_DAYS_THRESHOLD = 7;
export const CS2_THIN_BOOK_SPREAD_PCT = 5;
export const CS2_THIN_BOOK_ASK_QTY = 100;
export const CS2_PIT_LOOKBACK_DAYS = 400;
export const CS2_PIT_MIN_SAMPLES = 250;

export type Cs2PitState =
  | 'insufficient'
  | 'overheat'
  | 'deep_pit'
  | 'trend_right'
  | 'below_ma250_wait';

export type Cs2PitPricePoint = {
  date: string;
  price: number;
};

export type Cs2PitBook = {
  date: string;
  flash_min_price: number | null;
  bid_price: number | null;
  ask_qty: number | null;
  bid_qty: number | null;
};

export type Cs2PitSnapshot = {
  state: Cs2PitState;
  pos_365d: number;
  ma20: number | null;
  ma60: number | null;
  ma250: number | null;
  dist_ma20_pct: number | null;
  dist_ma250_pct: number | null;
  book_spread_pct: number | null;
  book_ask_qty: number | null;
  book_bid_qty: number | null;
  thin_book: boolean;
  sample_days: number;
};

export type Cs2PitAssessment = Cs2PitSnapshot & {
  strategy_tag: string;
  strategy_hint: string;
  pit_hint: string;
  position_level: '高位' | '中位' | '低位';
  days_since_latest: number;
  latest_date: string | null;
  latest_price: number | null;
  is_rare_supply: boolean;
  supply: Cs2SupplyInfo | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const toMs = (date: string) => Date.parse(`${date.slice(0, 10)}T00:00:00.000Z`);

export const subtractIsoDays = (isoDate: string, days: number) => {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

export const daysBetween = (fromDate: string, toDate: string) => {
  if (!fromDate || !toDate) return 0;
  const fromMs = toMs(fromDate);
  const toMsValue = toMs(toDate);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMsValue)) return 0;
  return Math.max(0, Math.round((toMsValue - fromMs) / DAY_MS));
};

const targetKey = (objectName: string, variantName: string) => `${objectName}|${variantName || ''}`;

const toNumberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toIntOrNull = (value: unknown) => {
  const number = toNumberOrNull(value);
  return number === null ? null : Math.trunc(number);
};

const round2 = (value: number) => parseFloat(value.toFixed(2));
const round4 = (value: number) => parseFloat(value.toFixed(4));

const formatPct = (value: number | null, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return '-';
  return `${value.toFixed(digits)}%`;
};

const formatSignedPct = (value: number | null, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return '-';
  const text = value.toFixed(digits);
  return `${value > 0 ? '+' : ''}${text}%`;
};

const meanLast = (points: Cs2PitPricePoint[], length: number) => {
  if (points.length < length) return null;
  const slice = points.slice(-length);
  return slice.reduce((sum, point) => sum + point.price, 0) / length;
};

const isRareSupply = (status: Cs2SupplyStatus | null | undefined) => (
  status === 'rare_discontinued' || status === 'capsule_discontinued'
);

const appendThinBookNote = (
  hint: string,
  thinBook: boolean,
  spreadPct: number | null,
  askQty: number | null
) => {
  if (!thinBook || hint.includes('盘口')) return hint;
  if (spreadPct !== null) {
    return `${hint} 盘口提示：买卖价差约 ${spreadPct.toFixed(1)}%（在售 ${askQty ?? '-'} 件），退出磨损明显高于 2% 费率。`;
  }
  return `${hint} 盘口提示：在售 ${askQty ?? '-'} 件，盘口偏浅，退出磨损明显高于 2% 费率。`;
};

const withSupplyPrefix = (label: string | null | undefined, hint: string) => (
  label ? `【${label}】${hint}` : hint
);

export const assessCs2Pit = ({
  points,
  book = null,
  supplyStatus = null,
  supplyLabel = null,
  asOfDate
}: {
  points: Cs2PitPricePoint[];
  book?: Cs2PitBook | null;
  supplyStatus?: Cs2SupplyStatus | null;
  supplyLabel?: string | null;
  asOfDate: string;
}): Cs2PitAssessment => {
  const cleaned = points
    .filter((point) => point.date && Number(point.price) > 0)
    .map((point) => ({ date: point.date.slice(0, 10), price: Number(point.price) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const latest = cleaned[cleaned.length - 1] || null;
  const sampleDays = cleaned.length;
  const daysSinceLatest = latest ? daysBetween(latest.date, asOfDate) : CS2_STALE_DAYS_THRESHOLD + 1;
  const ma20 = meanLast(cleaned, 20);
  const ma60 = meanLast(cleaned, 60);
  const ma250 = meanLast(cleaned, 250);
  const distMa20 = latest && ma20 ? (latest.price / ma20 - 1) * 100 : null;
  const distMa250 = latest && ma250 ? (latest.price / ma250 - 1) * 100 : null;

  let pos365 = 50;
  if (latest) {
    const windowStart = subtractIsoDays(latest.date, CS2_PIT_WINDOW_DAYS - 1);
    const windowPrices = cleaned.filter((point) => point.date >= windowStart).map((point) => point.price);
    const min = Math.min(...windowPrices);
    const max = Math.max(...windowPrices);
    pos365 = max === min ? 50 : ((latest.price - min) / (max - min)) * 100;
  }

  const flashMin = toNumberOrNull(book?.flash_min_price);
  const bidPrice = toNumberOrNull(book?.bid_price);
  const askQty = toIntOrNull(book?.ask_qty);
  const bidQty = toIntOrNull(book?.bid_qty);
  const spreadPct = flashMin !== null && bidPrice !== null && flashMin > 0 && bidPrice > 0
    ? ((flashMin - bidPrice) / bidPrice) * 100
    : null;
  const thinBook = (spreadPct !== null && spreadPct > CS2_THIN_BOOK_SPREAD_PCT)
    || (askQty !== null && askQty < CS2_THIN_BOOK_ASK_QTY);
  const rareSupply = isRareSupply(supplyStatus);

  let state: Cs2PitState = 'below_ma250_wait';
  let strategyTag = '高弹性中位等待';
  let positionLevel: Cs2PitAssessment['position_level'] = '中位';
  let pitHint = '';

  if (sampleDays < CS2_PIT_MIN_SAMPLES || daysSinceLatest > CS2_STALE_DAYS_THRESHOLD) {
    state = 'insufficient';
    strategyTag = '样本待积累';
    positionLevel = '中位';
    const reasons: string[] = [];
    if (sampleDays < CS2_PIT_MIN_SAMPLES) {
      reasons.push(`有效样本不足 250 日（当前 ${sampleDays} 日）`);
    }
    if (daysSinceLatest > CS2_STALE_DAYS_THRESHOLD) {
      reasons.push(`最新价格已停更 ${daysSinceLatest} 天`);
    }
    pitHint = `${reasons.join('，')}，暂不下结论。`;
  } else if ((distMa250 !== null && distMa250 > 25) || (distMa20 !== null && distMa20 > 15)) {
    state = 'overheat';
    strategyTag = '高弹性高位兑现';
    positionLevel = '高位';
    pitHint = `当前距年线 ${formatSignedPct(distMa250)}，距 MA20 ${formatSignedPct(distMa20)}，短期或年线过热脉冲区，严禁追高（含 7 天冷却锁风险）。`;
  } else if (
    pos365 < 20
    && distMa250 !== null && distMa250 <= -25
    && distMa20 !== null && distMa20 <= 10
  ) {
    state = 'deep_pit';
    positionLevel = '低位';
    if (rareSupply && !thinBook) {
      strategyTag = '高弹性低位候选';
      pitHint = `极深黄金坑观察（365天位置 ${formatPct(pos365)}、距年线 ${formatPct(distMa250)}），供给稀缺且盘口健康；防熊市续跌，仅极轻仓分批试水、留意 7 天锁。`;
    } else if (rareSupply && thinBook) {
      strategyTag = '中弹性低位观察';
      pitHint = `已入极深坑观察区，但盘口偏浅/买卖价差偏大（约 ${formatPct(spreadPct)}、在售 ${askQty ?? '-'} 件），退出磨损高，仅观察勿重仓。`;
    } else {
      strategyTag = '中弹性低位观察';
      pitHint = `虽入极深坑（365天 ${formatPct(pos365)}、距年线 ${formatPct(distMa250)}），但仍持续产出/增发，注意 7 天锁，不重仓硬接。`;
    }
  } else if (
    latest
    && ma20 !== null && latest.price > ma20
    && ma60 !== null && latest.price > ma60
    && distMa250 !== null && distMa250 > 0 && distMa250 <= 20
    && distMa20 !== null && distMa20 <= 10
  ) {
    state = 'trend_right';
    positionLevel = '中位';
    if (rareSupply && !thinBook) {
      strategyTag = '中弹性低位观察';
      pitHint = `年线上方温和右侧区（距年线 ${formatSignedPct(distMa250)}，历史回撤最可控），按右侧纪律轻仓跟踪、破支撑即走、不追拉高。`;
    } else {
      strategyTag = '中弹性继续观察';
      pitHint = '处于年线上方温和右侧，但持续增发或盘口偏浅，继续观察。';
    }
  } else {
    state = 'below_ma250_wait';
    strategyTag = '高弹性中位等待';
    positionLevel = '中位';
    pitHint = `365天分位 ${formatPct(pos365)}，距年线 ${formatSignedPct(distMa250)}，年线下方半山腰/弱反弹区（历史胜率偏低），耐心趴着等砸出深坑（365天<20% 且距年线 <= -25%）或真正站稳年线右侧。`;
  }

  pitHint = appendThinBookNote(pitHint, thinBook, spreadPct, askQty);
  const strategyHint = withSupplyPrefix(supplyLabel, pitHint);

  return {
    state,
    pos_365d: round2(pos365),
    ma20: ma20 === null ? null : round4(ma20),
    ma60: ma60 === null ? null : round4(ma60),
    ma250: ma250 === null ? null : round4(ma250),
    dist_ma20_pct: distMa20 === null ? null : round2(distMa20),
    dist_ma250_pct: distMa250 === null ? null : round2(distMa250),
    book_spread_pct: spreadPct === null ? null : round2(spreadPct),
    book_ask_qty: askQty,
    book_bid_qty: bidQty,
    thin_book: thinBook,
    sample_days: sampleDays,
    strategy_tag: strategyTag,
    strategy_hint: strategyHint,
    pit_hint: pitHint,
    position_level: positionLevel,
    days_since_latest: daysSinceLatest,
    latest_date: latest?.date || null,
    latest_price: latest ? round2(latest.price) : null,
    is_rare_supply: rareSupply,
    supply: null
  };
};

const marketBookTableExists = async (db: any) => {
  const row = await db.get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'market_book_snapshots'"
  );
  return Boolean(row);
};

export const loadCs2PitAssessments = async (
  db: any,
  asOfDate: string
): Promise<Map<string, Cs2PitAssessment>> => {
  const result = new Map<string, Cs2PitAssessment>();
  if (!asOfDate) return result;

  const startDate = subtractIsoDays(asOfDate, CS2_PIT_LOOKBACK_DAYS - 1);
  const priceRows = await db.all(
    `SELECT object_name, COALESCE(variant, '') AS variant_name, date, price, id
       FROM price_records
      WHERE category = ? AND date >= ? AND date <= ? AND price > 0
      ORDER BY date ASC, id ASC`,
    [YOUPIN_CS2_CATEGORY_NAME, startDate, asOfDate]
  );

  const series = new Map<string, Map<string, Cs2PitPricePoint>>();
  priceRows.forEach((row: any) => {
    const key = targetKey(String(row.object_name || ''), String(row.variant_name || ''));
    if (!series.has(key)) series.set(key, new Map());
    series.get(key)?.set(String(row.date).slice(0, 10), {
      date: String(row.date).slice(0, 10),
      price: Number(row.price)
    });
  });

  const books = new Map<string, Cs2PitBook>();
  if (await marketBookTableExists(db)) {
    const bookRows = await db.all(
      `SELECT object_name, COALESCE(variant, '') AS variant_name, date,
              flash_min_price, bid_price, ask_qty, flash_selling_qty, bid_qty
         FROM market_book_snapshots
        WHERE category = ? AND date <= ?
        ORDER BY date ASC, captured_at ASC, id ASC`,
      [YOUPIN_CS2_CATEGORY_NAME, asOfDate]
    );
    bookRows.forEach((row: any) => {
      const askQty = toIntOrNull(row.ask_qty);
      books.set(targetKey(String(row.object_name || ''), String(row.variant_name || '')), {
        date: String(row.date).slice(0, 10),
        flash_min_price: toNumberOrNull(row.flash_min_price),
        bid_price: toNumberOrNull(row.bid_price),
        ask_qty: askQty !== null ? askQty : toIntOrNull(row.flash_selling_qty),
        bid_qty: toIntOrNull(row.bid_qty)
      });
    });
  }

  const supplyMap = await loadCs2SupplyMap(db);
  series.forEach((days, key) => {
    const splitAt = key.indexOf('|');
    const objectName = splitAt >= 0 ? key.slice(0, splitAt) : key;
    const variantName = splitAt >= 0 ? key.slice(splitAt + 1) : '';
    const resolved = resolveCs2Supply(supplyMap, objectName, variantName);
    const points = Array.from(days.values());
    const preview = assessCs2Pit({
      points,
      book: books.get(key) || null,
      supplyStatus: resolved?.status || null,
      asOfDate
    });
    const supply = buildCs2SupplyInfoForTarget(
      objectName,
      variantName,
      resolved,
      preview.pos_365d
    );
    const assessment = assessCs2Pit({
      points,
      book: books.get(key) || null,
      supplyStatus: supply?.status || resolved?.status || null,
      supplyLabel: supply?.label || null,
      asOfDate
    });
    assessment.supply = supply
      ? { ...supply, pit_hint: assessment.pit_hint }
      : null;
    result.set(key, assessment);
  });

  return result;
};

export const applyCs2PitAssessment = (item: any, assessment: Cs2PitAssessment) => {
  Object.assign(item, {
    strategy_tag: assessment.strategy_tag,
    strategy_hint: assessment.strategy_hint,
    action_hint: assessment.strategy_hint,
    position_rate: assessment.pos_365d,
    position_level: assessment.position_level,
    position_window_days: CS2_PIT_WINDOW_DAYS,
    is_bottom_testing: false,
    recent_spike_pullback: false,
    score_model_version: CS2_PIT_MODEL_VERSION,
    cs2_pit: {
      state: assessment.state,
      pos_365d: assessment.pos_365d,
      ma20: assessment.ma20,
      ma60: assessment.ma60,
      ma250: assessment.ma250,
      dist_ma20_pct: assessment.dist_ma20_pct,
      dist_ma250_pct: assessment.dist_ma250_pct,
      book_spread_pct: assessment.book_spread_pct,
      book_ask_qty: assessment.book_ask_qty,
      book_bid_qty: assessment.book_bid_qty,
      thin_book: assessment.thin_book,
      sample_days: assessment.sample_days
    }
  });
  if (assessment.supply) {
    item.cs2_supply = {
      ...assessment.supply,
      pit_hint: assessment.pit_hint
    };
  } else if (item.cs2_supply) {
    item.cs2_supply = {
      ...item.cs2_supply,
      pit_hint: assessment.pit_hint
    };
  }
};
