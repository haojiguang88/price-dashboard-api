import {
  calcNetExitUnitPrice,
  getCategorySellFeeRate
} from '../constants/tradingFeePolicy';
import {
  buildMarketTargetKey,
  getLatestMarketBookMap,
  roundMetric,
  type LatestMarketBook
} from './marketBook';

export type PlanKind = 'buying' | 'selling';
export type PlanTriggerState = 'triggered' | 'near' | 'waiting' | 'unknown';
export type PlanReferenceSource = 'ask' | 'bid' | 'price_record' | 'none';

export interface PlanMarketContext {
  current_price: number | null;
  price_date: string | null;
  bid_price: number | null;
  bid_qty: number | null;
  ask_price: number | null;
  ask_qty: number | null;
  book_date: string | null;
  sell_fee_rate: number;
  reference_price: number | null;
  reference_source: PlanReferenceSource;
  next_trigger_price: number | null;
  net_next_trigger_price?: number | null;
  gap_percent: number | null;
  trigger_state: PlanTriggerState;
}

interface PlanBatchLike {
  target_price?: number;
  remaining_quantity?: number;
  status?: string;
}

interface PlanLike {
  category_name?: unknown;
  object_name?: unknown;
  variant_name?: unknown;
  target_price?: unknown;
  status?: unknown;
  batches?: PlanBatchLike[];
}

interface LatestPrice {
  price: number;
  date: string | null;
  source?: string;
}

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const incompleteBatches = (plan: PlanLike): PlanBatchLike[] => (
  (plan.batches || []).filter((batch) => (
    String(batch.status || '') !== 'completed'
    && toFiniteNumber(batch.remaining_quantity, 0) > 0
  ))
);

export const resolveNextTriggerPrice = (kind: PlanKind, plan: PlanLike): number | null => {
  const openBatches = incompleteBatches(plan);
  const prices = openBatches
    .map((batch) => toFiniteNumber(batch.target_price, 0))
    .filter((price) => price > 0);

  if (prices.length > 0) {
    return kind === 'buying' ? Math.max(...prices) : Math.min(...prices);
  }

  const fallback = toFiniteNumber(plan.target_price, 0);
  return fallback > 0 ? fallback : null;
};

export const buildPlanMarketContext = (
  kind: PlanKind,
  plan: PlanLike,
  latestPrice?: LatestPrice | null,
  book?: LatestMarketBook | null
): PlanMarketContext => {
  const sellFeeRate = getCategorySellFeeRate(String(plan.category_name || ''));
  const currentPrice = latestPrice && Number.isFinite(latestPrice.price) ? latestPrice.price : null;
  const bidPrice = book?.bid_price ?? null;
  const askPrice = book?.ask_price ?? null;
  const nextTriggerPrice = resolveNextTriggerPrice(kind, plan);

  let referencePrice: number | null = null;
  let referenceSource: PlanReferenceSource = 'none';
  if (kind === 'buying') {
    if (askPrice !== null && askPrice > 0) {
      referencePrice = askPrice;
      referenceSource = 'ask';
    } else if (currentPrice !== null && currentPrice > 0) {
      referencePrice = currentPrice;
      referenceSource = 'price_record';
    }
  } else if (bidPrice !== null && bidPrice > 0) {
    referencePrice = bidPrice;
    referenceSource = 'bid';
  } else if (currentPrice !== null && currentPrice > 0) {
    referencePrice = currentPrice;
    referenceSource = 'price_record';
  }

  let gapPercent: number | null = null;
  let triggerState: PlanTriggerState = 'unknown';
  if (referencePrice !== null && nextTriggerPrice !== null && nextTriggerPrice > 0) {
    gapPercent = roundMetric(((referencePrice - nextTriggerPrice) / nextTriggerPrice) * 100);
    if (kind === 'buying') {
      if (referencePrice <= nextTriggerPrice) triggerState = 'triggered';
      else if ((gapPercent ?? 100) <= 5) triggerState = 'near';
      else triggerState = 'waiting';
    } else if (referencePrice >= nextTriggerPrice) {
      triggerState = 'triggered';
    } else if ((gapPercent ?? -100) >= -5) {
      triggerState = 'near';
    } else {
      triggerState = 'waiting';
    }
  }

  const context: PlanMarketContext = {
    current_price: currentPrice,
    price_date: latestPrice?.date ?? null,
    bid_price: bidPrice,
    bid_qty: book?.bid_qty ?? null,
    ask_price: askPrice,
    ask_qty: book?.ask_qty ?? null,
    book_date: book?.book_date ?? null,
    sell_fee_rate: sellFeeRate,
    reference_price: referencePrice === null ? null : roundMetric(referencePrice),
    reference_source: referenceSource,
    next_trigger_price: nextTriggerPrice === null ? null : roundMetric(nextTriggerPrice),
    gap_percent: gapPercent,
    trigger_state: triggerState
  };

  if (kind === 'selling' && nextTriggerPrice !== null) {
    context.net_next_trigger_price = roundMetric(calcNetExitUnitPrice(nextTriggerPrice, sellFeeRate));
  }

  return context;
};

export const attachPlanMarketContexts = async <T extends PlanLike>(
  db: any,
  kind: PlanKind,
  plans: T[],
  latestPriceMap: Map<string, LatestPrice>
) => {
  const bookMap = await getLatestMarketBookMap(db);
  return plans.map((plan) => {
    const key = buildMarketTargetKey(plan.category_name, plan.object_name, plan.variant_name);
    return {
      ...plan,
      market_context: buildPlanMarketContext(
        kind,
        plan,
        latestPriceMap.get(key) || null,
        bookMap.get(key) || null
      )
    };
  });
};

export const isAlertTriggerState = (state: PlanTriggerState) => (
  state === 'triggered' || state === 'near'
);
