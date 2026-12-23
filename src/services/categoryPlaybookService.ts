/**
 * 按生意类型给结论，不用同一套 30 天弹性量所有品类。
 *
 * 用户口径（2026-12-23）：
 * - 龙钞：货源集中、是龙头、有承接、发行量锁死，跌到币商成本区就可以分批。
 * - 白酒、手机、游戏机是撸货品类，赚电商促销和档口之间的差价；做之前先核实档口成交价。
 *   系统记的是回收价/档口报价，也就是出货价，曲线走低不等于便宜。
 * - 25 龙银是龙头，比白银硬：第一批位附近先进一小批，银价企稳再加，跌破收不回来就停手。
 * - 26 龙银基本跟着银价走，银价没企稳就不碰。
 */
import { assessPopmartSwing, POPMART_SWING_WINDOW_DAYS } from './popmartSwingService';

export const DRAGON_NOTE = { category: '纪念钞', object: '龙钞' } as const;
export const SPREAD_CATEGORIES = new Set([
  '白酒', '苹果手机', '小米', '红米', '华为', 'OPPO', 'VIVO', 'iQOO', '一加', '荣耀', '游戏机'
]);

export const SILVER_DRAGON = { category: '纪念币', object: '龙银币', leader: '2025年信泰评级', follower: '2026年信泰评级' } as const;

const STALE_DAYS = 7;
/** 第一批位上方 3% 以内都算"附近" */
const ENTRY_NEAR_RATE = 1.03;
/** 连续这么多天没站回第一批位，算收不回来 */
const ENTRY_LOST_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

export interface DealerCost { low: number; high: number; confirmed_at: string }

/** 币商成本按散张算，标10 折成单张再比。 */
const notesPerUnit = (variantName: string) => (variantName.startsWith('标10') ? 10 : 1);

export const assessDragonNote = ({
  variantName,
  points,
  dealerCost,
  asOfDate
}: {
  variantName: string;
  points: Array<{ date: string; price: number; price_kind: string | null }>;
  dealerCost: DealerCost | null;
  asOfDate: string;
}) => {
  const swing = assessPopmartSwing({ points, book: null, supply: null, asOfDate });
  const latest = points[points.length - 1];
  const units = notesPerUnit(variantName);
  const unitPrice = (latest?.price ?? 0) / units;
  const unitText = units > 1 ? `折单张 ¥${unitPrice.toFixed(1)}` : `现价 ¥${unitPrice.toFixed(1)}`;
  const costText = dealerCost
    ? `币商成本 ¥${dealerCost.low}–${dealerCost.high}（${dealerCost.confirmed_at} 确认）`
    : '币商成本还没填';
  const waveText = swing.wave_low && swing.wave_high
    ? `近 180 天最大一波 ¥${swing.wave_low.price.toFixed(0)}→¥${swing.wave_high.price.toFixed(0)}，扣 3% 后 ${swing.wave_rate.toFixed(1)}%。`
    : '';
  const falling = swing.stage === '下行' || swing.stage === '未企稳';

  let tag: string;
  let hint: string;
  if (!latest || daysBetween(latest.date, asOfDate) > STALE_DAYS || swing.stage === '样本不足') {
    tag = '样本待积累';
    hint = `最新价格停在 ${latest?.date || '未知'}，先补价格。`;
  } else if (dealerCost && unitPrice <= dealerCost.high) {
    tag = '成本区可分批';
    hint = `${unitText}，${unitPrice < dealerCost.low ? '已跌破' : '在'}${costText}。${
      falling ? '还在往下走，只先进一小批，企稳再加，别一次打满。' : '已经横住，可以按计划分批。'
    }${waveText}`;
  } else if (swing.stage === '高位') {
    tag = '高弹性高位兑现';
    hint = `现在在高位，有货分批兑现，新货不追。${unitText}，${costText}。${waveText}`;
  } else {
    const gap = dealerCost ? `，离成本区上沿还有 ${((1 - dealerCost.high / unitPrice) * 100).toFixed(1)}%` : '';
    tag = falling ? '有浪等企稳' : '高弹性中位等待';
    hint = `${unitText}，${costText}${gap}。${falling ? '还没企稳，先等。' : '位置不够低，等回落。'}${waveText}`;
  }
  return { tag, hint, swing };
};

type SeriesPoint = { date: string; price: number; price_kind: string | null };

export const assessSilverDragon = ({
  isLeader,
  points,
  silverPoints,
  entryPrice,
  asOfDate
}: {
  isLeader: boolean;
  points: SeriesPoint[];
  silverPoints: SeriesPoint[];
  entryPrice: number | null;
  asOfDate: string;
}) => {
  const swing = assessPopmartSwing({ points, book: null, supply: null, asOfDate });
  const silver = assessPopmartSwing({ points: silverPoints, book: null, supply: null, asOfDate });
  const latest = points[points.length - 1];
  const latestSilver = silverPoints[silverPoints.length - 1];
  const silverFresh = Boolean(latestSilver) && daysBetween(latestSilver.date, asOfDate) <= STALE_DAYS;
  const silverStable = silverFresh && !['下行', '未企稳', '样本不足'].includes(silver.stage);
  const silverText = silverFresh
    ? `银价 ¥${latestSilver.price}，${silverStable ? '已经企稳' : '还没企稳'}。`
    : '银价数据过期，先补银价。';
  let tag: string;
  let hint: string;

  if (!latest || daysBetween(latest.date, asOfDate) > STALE_DAYS) {
    tag = '样本待积累';
    hint = `最新价格停在 ${latest?.date || '未知'}，先补价格。`;
  } else if (!isLeader) {
    tag = silverStable ? '跟银价看' : '等银价企稳';
    hint = `不是龙头，基本跟着银价走。${silverText}${silverStable ? '可以看，但不当龙头买。' : '不碰。'}`;
  } else if (!entryPrice) {
    tag = silverStable ? '跟银价看' : '等银价企稳';
    hint = `第一批位还没填。${silverText}`;
  } else if (latest.price < entryPrice) {
    const lastAbove = [...points].reverse().find(point => point.price >= entryPrice);
    const firstDate = points[0].date;
    const lost = daysBetween(lastAbove?.date ?? firstDate, asOfDate) > ENTRY_LOST_DAYS;
    tag = lost ? '跌破停手' : '低位可分批';
    hint = lost
      ? `跌破 ¥${entryPrice} 后 ${ENTRY_LOST_DAYS} 天没收回来，龙头溢价松了，停手不加。${silverText}`
      : `刚跌破 ¥${entryPrice}，先看 ${ENTRY_LOST_DAYS} 天内能不能收回来，收不回来就停手。${silverText}`;
  } else if (latest.price <= entryPrice * ENTRY_NEAR_RATE) {
    tag = '低位可分批';
    hint = `到第一批位 ¥${entryPrice} 附近，${silverStable ? '银价也稳了，可以按计划分批。' : '先进一小批，银价企稳再加。'}${silverText}`;
  } else if (swing.stage === '高位') {
    tag = '高弹性高位兑现';
    hint = `现在在高位，有货分批兑现，新货不追。${silverText}`;
  } else {
    tag = '高弹性中位等待';
    hint = `龙头，比白银硬，但还没到位。现价 ¥${latest.price}，离第一批位 ¥${entryPrice} 还有 ${((1 - entryPrice / latest.price) * 100).toFixed(1)}%。${silverText}`;
  }
  return { tag, hint, swing };
};

export const buildSpreadConclusion = (
  item: { category_name: string; current_price: number; current_date: string },
  tradeBlock: { reason: string; since: string } | null,
  asOfDate: string
) => {
  if (tradeBlock) {
    return { tag: '暂时不能撸', hint: `${tradeBlock.reason}（${tradeBlock.since} 记）价格只记账，不当机会。` };
  }
  const stale = item.current_date && daysBetween(item.current_date, asOfDate) > STALE_DAYS;
  const priceText = `¥${item.current_price}（${item.current_date}${stale ? '，已过期，先重新问价' : ''}）`;
  return {
    tag: '看差价',
    hint: `撸货品类，不看波段。出货参考价 ${priceText}，这不是进货价，跌了不等于便宜。`
      + '电商到手价明显低于它才做；动手前先问档口收不收、实际给多少。'
  };
};

const parseExtra = (value: unknown): Record<string, any> => {
  try {
    const parsed = JSON.parse(String(value || '{}'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

export const applyCategoryPlaybooks = async (db: any, results: any[], asOfDate: string) => {
  const dragonItems = results.filter(item => (
    item.category_name === DRAGON_NOTE.category && item.object_name === DRAGON_NOTE.object
  ));
  const silverItems = results.filter(item => (
    item.category_name === SILVER_DRAGON.category && item.object_name === SILVER_DRAGON.object
    && [SILVER_DRAGON.leader, SILVER_DRAGON.follower].includes(item.variant_name)
  ));
  const spreadItems = results.filter(item => SPREAD_CATEGORIES.has(item.category_name));
  if (!asOfDate || (dragonItems.length === 0 && silverItems.length === 0 && spreadItems.length === 0)) return;

  const extras = new Map<string, Record<string, any>>();
  const profiles = await db.all(
    `SELECT category_name, extra_json FROM category_profiles
      WHERE COALESCE(object_name, '') = '' AND COALESCE(variant_name, '') = ''
        AND COALESCE(is_deleted, 0) = 0 AND status = 'active'`
  );
  profiles.forEach((row: any) => extras.set(row.category_name, parseExtra(row.extra_json)));

  spreadItems.forEach(item => {
    const block = extras.get(item.category_name)?.trade_block;
    const { tag, hint } = buildSpreadConclusion(
      item,
      block?.reason ? { reason: String(block.reason), since: String(block.since || '') } : null,
      asOfDate
    );
    Object.assign(item, { strategy_tag: tag, strategy_hint: hint, action_hint: hint, is_bottom_testing: false, recent_spike_pullback: false });
  });

  const startDate = new Date(Date.parse(asOfDate) - (POPMART_SWING_WINDOW_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const loadSeries = async (category: string, objectName: string, variantName: string): Promise<SeriesPoint[]> => {
    const rows = await db.all(
      `SELECT date, price FROM price_records
        WHERE category = ? AND object_name = ? AND COALESCE(variant, '') = ? AND date >= ? AND date <= ?
        ORDER BY date ASC, created_at ASC, id ASC`,
      [category, objectName, variantName, startDate, asOfDate]
    );
    // 同一天保留最后一条
    const days = new Map<string, SeriesPoint>();
    rows.forEach((row: any) => days.set(row.date, { date: row.date, price: Number(row.price), price_kind: null }));
    return Array.from(days.values());
  };
  const applyLongWindow = (item: any, result: { tag: string; hint: string; swing: { position_rate: number } }) => {
    const position = parseFloat(result.swing.position_rate.toFixed(2));
    Object.assign(item, {
      strategy_tag: result.tag,
      strategy_hint: result.hint,
      action_hint: result.hint,
      position_rate: position,
      position_level: position >= 70 ? '高位' : position < 35 ? '低位' : '中位',
      position_window_days: POPMART_SWING_WINDOW_DAYS,
      is_bottom_testing: false,
      recent_spike_pullback: false
    });
  };

  if (silverItems.length > 0) {
    const silverPoints = await loadSeries('贵金属', '白银', '');
    const profile = await db.get(
      `SELECT extra_json FROM category_profiles
        WHERE category_name = ? AND object_name = ? AND variant_name = ?
          AND COALESCE(is_deleted, 0) = 0 AND status = 'active' ORDER BY id LIMIT 1`,
      [SILVER_DRAGON.category, SILVER_DRAGON.object, SILVER_DRAGON.leader]
    );
    const entryPrice = Number(parseExtra(profile?.extra_json).entry_plan?.first_batch) || null;
    for (const item of silverItems) {
      applyLongWindow(item, assessSilverDragon({
        isLeader: item.variant_name === SILVER_DRAGON.leader,
        points: await loadSeries(SILVER_DRAGON.category, SILVER_DRAGON.object, item.variant_name),
        silverPoints,
        entryPrice,
        asOfDate
      }));
    }
  }

  if (dragonItems.length === 0) return;
  const cost = extras.get(DRAGON_NOTE.category)?.dealer_cost;
  const dealerCost: DealerCost | null = Number(cost?.low) > 0 && Number(cost?.high) >= Number(cost?.low)
    ? { low: Number(cost.low), high: Number(cost.high), confirmed_at: String(cost.confirmed_at || '未知') }
    : null;
  for (const item of dragonItems) {
    const variantName = item.variant_name === '-' ? '' : String(item.variant_name || '');
    applyLongWindow(item, assessDragonNote({
      variantName,
      points: await loadSeries(DRAGON_NOTE.category, DRAGON_NOTE.object, variantName),
      dealerCost,
      asOfDate
    }));
  }
};
