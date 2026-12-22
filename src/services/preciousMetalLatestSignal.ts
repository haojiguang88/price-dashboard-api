import {
  buildAnnualEntryOpportunityReport,
  buildGoldAnnualObservationReport,
  type AnnualEntryOpportunityItem
} from "./annualEntryOpportunityService";
import type { MarketAssistRuleInput } from "./marketAssistEvaluator";
import type { MarketOhlcvPoint } from "./marketRealtimeInterpretation";

export interface PreciousMetalLatestSignal {
  asset: "gold" | "silver";
  symbol: string;
  latest_trade_date: string | null;
  is_entry_active: boolean;
  entry_type: AnnualEntryOpportunityItem["entry_type"] | null;
  entry_label: string;
  entry_date: string | null;
  state_label: string | null;
  reason: string;
  mapped_strategy_tag: "高弹性低位候选" | "中弹性低位观察" | "中弹性继续观察";
}

const ACTIVE_SIGNAL_MAX_TRADING_DAYS_GAP = 5;

const countTradingDaysAfter = (
  points: MarketOhlcvPoint[],
  targetDate: string
): number => {
  const index = points.findIndex(point => String(point.trade_date || point.date || "") === targetDate);
  if (index < 0) return Number.POSITIVE_INFINITY;
  return points.length - 1 - index;
};

const loadAnchorSeriesAndRules = async (
  db: any,
  symbol: string,
  source: string,
  ruleGroup: string
) => {
  const [points, rules] = await Promise.all([
    db.all(
      `SELECT trade_date, open, high, low, close, volume, updated_at
       FROM market_anchor_daily_prices
       WHERE symbol = ?
         AND source = ?
         AND close IS NOT NULL
       ORDER BY trade_date DESC
       LIMIT 650`,
      [symbol, source]
    ) as Promise<MarketOhlcvPoint[]>,
    db.all(
      `SELECT rule_key, rule_type, threshold_json, status, display_order
       FROM market_assist_rules
       WHERE asset_symbol = ?
         AND rule_group = ?
         AND status = 'active'
       ORDER BY display_order ASC`,
      [symbol, ruleGroup]
    ) as Promise<MarketAssistRuleInput[]>
  ]);
  return {
    points: [...(points || [])].reverse(),
    rules: rules || []
  };
};

export const loadPreciousMetalLatestSignals = async (
  db: any
): Promise<{ gold: PreciousMetalLatestSignal | null; silver: PreciousMetalLatestSignal | null }> => {
  try {
    const [goldData, silverData] = await Promise.all([
      loadAnchorSeriesAndRules(db, "XAUUSD", "twelvedata", "precious_metal_plan"),
      loadAnchorSeriesAndRules(db, "SGE_AGTD", "tushare_sge", "silver_swing_plan")
    ]);

    let goldSignal: PreciousMetalLatestSignal | null = null;
    if (goldData.points.length > 0 && goldData.rules.length > 0) {
      const latestGoldDate = String(goldData.points[goldData.points.length - 1].trade_date || "");
      const latestYear = Number(latestGoldDate.slice(0, 4)) || new Date().getFullYear();
      const report = buildGoldAnnualObservationReport({
        year: latestYear,
        goldPoints: goldData.points,
        goldRules: goldData.rules
      });
      const latestItem = report.items[report.items.length - 1] || null;
      const gap = latestItem ? countTradingDaysAfter(goldData.points, latestItem.trade_date) : Number.POSITIVE_INFINITY;
      const isRecent = gap <= ACTIVE_SIGNAL_MAX_TRADING_DAYS_GAP;
      const isCandidate = Boolean(latestItem && isRecent && latestItem.entry_type === "candidate_pool");
      const isImproving = Boolean(latestItem && isRecent && latestItem.entry_type === "value_improving");
      const isActive = isCandidate || isImproving;

      goldSignal = {
        asset: "gold",
        symbol: "XAUUSD",
        latest_trade_date: latestGoldDate || null,
        is_entry_active: isActive,
        entry_type: latestItem?.entry_type ?? null,
        entry_label: isActive && latestItem ? latestItem.entry_label : "继续观察",
        entry_date: latestItem?.trade_date ?? null,
        state_label: latestItem?.state_label ?? null,
        reason: isActive && latestItem
          ? `[贵金属大盘] ${latestItem.trade_date} 触发「${latestItem.entry_label}」：${latestItem.conclusion_reason}`
          : latestItem
            ? `[贵金属大盘] 最近一次信号为 ${latestItem.trade_date}「${latestItem.entry_label}」，当前以贵金属大盘行情页面为主继续观察。`
            : "[贵金属大盘] 当前未触发候选/改善信号，继续观察。",
        mapped_strategy_tag: isCandidate
          ? "高弹性低位候选"
          : isImproving
            ? "中弹性低位观察"
            : "中弹性继续观察"
      };
    }

    let silverSignal: PreciousMetalLatestSignal | null = null;
    if (silverData.points.length > 0 && silverData.rules.length > 0) {
      const latestSilverDate = String(silverData.points[silverData.points.length - 1].trade_date || "");
      const latestYear = Number(latestSilverDate.slice(0, 4)) || new Date().getFullYear();
      const report = buildAnnualEntryOpportunityReport({
        year: latestYear,
        silverPoints: silverData.points,
        silverRules: silverData.rules,
        goldPoints: goldData.points,
        goldRules: goldData.rules
      });
      const latestItem = report.items[report.items.length - 1] || null;
      const gap = latestItem ? countTradingDaysAfter(silverData.points, latestItem.trade_date) : Number.POSITIVE_INFINITY;
      const isRecent = gap <= ACTIVE_SIGNAL_MAX_TRADING_DAYS_GAP;
      const isNormal = Boolean(latestItem && isRecent && latestItem.entry_type === "normal_plan");
      const isSmall = Boolean(latestItem && isRecent && latestItem.entry_type === "small_batch");
      const isActive = isNormal || isSmall;

      silverSignal = {
        asset: "silver",
        symbol: "SGE_AGTD",
        latest_trade_date: latestSilverDate || null,
        is_entry_active: isActive,
        entry_type: latestItem?.entry_type ?? null,
        entry_label: isActive && latestItem ? latestItem.entry_label : "继续观察",
        entry_date: latestItem?.trade_date ?? null,
        state_label: latestItem?.state_label ?? null,
        reason: isActive && latestItem
          ? `[贵金属大盘] ${latestItem.trade_date} 触发「${latestItem.entry_label}」：${latestItem.conclusion_reason}`
          : latestItem
            ? `[贵金属大盘] 最近一次入场信号为 ${latestItem.trade_date}「${latestItem.entry_label}」，当前未处于新触发窗口，继续观察。`
            : "[贵金属大盘] 当前未触发小仓/正式入场信号，继续观察。",
        mapped_strategy_tag: isNormal
          ? "高弹性低位候选"
          : isSmall
            ? "中弹性低位观察"
            : "中弹性继续观察"
      };
    }

    return { gold: goldSignal, silver: silverSignal };
  } catch (error) {
    console.warn("[elasticity] failed to load precious metal latest signals:", error instanceof Error ? error.message : error);
    return { gold: null, silver: null };
  }
};
