import { isValidDateOnly, isValidLocalDateTime } from './dateValidation';
import {
  calcBreakevenSellPrice,
  calcNetExitUnitPrice,
  getCategorySellFeeRate
} from '../constants/tradingFeePolicy';

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const toNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
};

export const roundMetric = (value: number | null, digits = 2) => {
  if (value === null || !Number.isFinite(value)) return null;
  return Number(value.toFixed(digits));
};

export const buildMarketTargetKey = (
  categoryName: unknown,
  objectName: unknown,
  variantName: unknown
) => [
  String(categoryName || '').trim(),
  String(objectName || '').trim(),
  String(variantName || '').trim()
].join('|');

export const tableExists = async (db: any, tableName: string) => {
  const row = await db.get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    [tableName]
  );
  return Boolean(row);
};

export const tableHasColumn = async (db: any, tableName: string, columnName: string) => {
  if (!(await tableExists(db, tableName))) return false;
  const columns = await db.all(`PRAGMA table_info(${tableName})`);
  return columns.some((column: any) => String(column.name) === columnName);
};

export interface LatestMarketBook {
  bid_price: number | null;
  bid_qty: number | null;
  ask_price: number | null;
  ask_qty: number | null;
  book_date: string | null;
}

export const getLatestMarketBookMap = async (db: any) => {
  const map = new Map<string, LatestMarketBook>();
  if (!(await tableExists(db, 'market_book_snapshots'))) return map;

  const rows = await db.all(`
    SELECT
      category,
      object_name,
      COALESCE(variant, '') AS variant_name,
      bid_price,
      bid_qty,
      flash_min_price,
      flash_selling_qty,
      ask_qty,
      date
    FROM (
      SELECT
        category,
        object_name,
        COALESCE(variant, '') AS variant,
        bid_price,
        bid_qty,
        flash_min_price,
        flash_selling_qty,
        ask_qty,
        date,
        ROW_NUMBER() OVER (
          PARTITION BY category, object_name, COALESCE(variant, '')
          ORDER BY date DESC, captured_at DESC, id DESC
        ) AS rn
      FROM market_book_snapshots
    ) latest_books
    WHERE rn = 1
  `);

  for (const row of rows) {
    const askQty = toNullableNumber(row.flash_selling_qty ?? row.ask_qty);
    map.set(buildMarketTargetKey(row.category, row.object_name, row.variant_name), {
      bid_price: toNullableNumber(row.bid_price),
      bid_qty: toNullableNumber(row.bid_qty),
      ask_price: toNullableNumber(row.flash_min_price),
      ask_qty: askQty,
      book_date: row.date || null
    });
  }

  return map;
};

/** 将 YYYY-MM-DD 或 YYYY-MM-DDTHH:mm 视为上海本地时间。 */
export const parseUnlockAt = (value: unknown): Date | null => {
  const text = String(value || '').trim();
  if (!text) return null;
  if (isValidDateOnly(text)) {
    const parsed = new Date(`${text}T00:00:00+08:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (isValidLocalDateTime(text)) {
    const normalized = text.replace(' ', 'T');
    const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)
      ? `${normalized}:00`
      : normalized;
    const parsed = new Date(`${withSeconds}+08:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const isBatchLocked = (unlockAt: unknown, now = new Date()) => {
  const unlock = parseUnlockAt(unlockAt);
  if (!unlock) return false;
  return unlock.getTime() > now.getTime();
};

export interface PositionLockStats {
  unlocked_quantity: number;
  locked_quantity: number;
  next_unlock_at: string | null;
}

export const getPositionLockStatsMap = async (db: any, now = new Date()) => {
  const map = new Map<string, PositionLockStats>();
  if (!(await tableExists(db, 'position_batches'))) return map;
  const hasUnlockAt = await tableHasColumn(db, 'position_batches', 'unlock_at');

  const rows = await db.all(`
    SELECT
      position_id,
      remaining_quantity
      ${hasUnlockAt ? ', unlock_at' : ''}
    FROM position_batches
    WHERE remaining_quantity > 0
  `);

  for (const row of rows) {
    const positionId = String(row.position_id);
    const remaining = toFiniteNumber(row.remaining_quantity, 0);
    const locked = hasUnlockAt && isBatchLocked(row.unlock_at, now);
    const current = map.get(positionId) || {
      unlocked_quantity: 0,
      locked_quantity: 0,
      next_unlock_at: null as string | null
    };

    if (locked) {
      current.locked_quantity += remaining;
      const unlockAt = String(row.unlock_at || '').trim();
      if (unlockAt) {
        const currentUnlock = parseUnlockAt(current.next_unlock_at);
        const nextUnlock = parseUnlockAt(unlockAt);
        if (!currentUnlock || (nextUnlock && nextUnlock.getTime() < currentUnlock.getTime())) {
          current.next_unlock_at = unlockAt;
        }
      }
    } else {
      current.unlocked_quantity += remaining;
    }
    map.set(positionId, current);
  }

  return map;
};

export const remainingCostSql = (alias?: string) => {
  const prefix = alias ? `${alias}.` : '';
  return `SUM(${prefix}remaining_quantity * (${prefix}batch_price + CASE WHEN ${prefix}batch_quantity > 0 THEN COALESCE(${prefix}buy_fee, 0) / ${prefix}batch_quantity ELSE 0 END))`;
};

export const calcBatchUnitCost = (batchPrice: number, batchQuantity: number, buyFee: number) => (
  toFiniteNumber(batchPrice, 0)
  + (toFiniteNumber(batchQuantity, 0) > 0 ? toFiniteNumber(buyFee, 0) / toFiniteNumber(batchQuantity, 0) : 0)
);

export type ExitPriceSource = 'bid' | 'price_record' | 'none';

export interface PositionExitLoopFields {
  sell_fee_rate: number;
  breakeven_price: number;
  bid_price: number | null;
  bid_qty: number | null;
  ask_price: number | null;
  ask_qty: number | null;
  book_date: string | null;
  exit_price_source: ExitPriceSource;
  gross_exit_price: number | null;
  net_exit_price: number | null;
  net_exit_value: number | null;
  net_profit: number | null;
  net_profit_rate: number | null;
  unlocked_quantity: number;
  locked_quantity: number;
  next_unlock_at: string | null;
  low_bid_liquidity: boolean;
}

export const buildPositionExitLoopFields = (input: {
  category_name: string;
  total_quantity: number;
  total_cost: number;
  avg_price: number;
  current_price: number | null;
  book?: LatestMarketBook | null;
  lock?: PositionLockStats | null;
}): PositionExitLoopFields => {
  const sellFeeRate = getCategorySellFeeRate(input.category_name);
  const totalQuantity = toFiniteNumber(input.total_quantity, 0);
  const totalCost = toFiniteNumber(input.total_cost, 0);
  const avgPrice = toFiniteNumber(input.avg_price, 0);
  const bidPrice = input.book?.bid_price ?? null;
  const bidQty = input.book?.bid_qty ?? null;
  const askPrice = input.book?.ask_price ?? null;
  const askQty = input.book?.ask_qty ?? null;
  const bookDate = input.book?.book_date ?? null;
  const currentPrice = input.current_price === null || input.current_price === undefined
    ? null
    : toNullableNumber(input.current_price);

  let exitPriceSource: ExitPriceSource = 'none';
  let grossExitPrice: number | null = null;
  if (bidPrice !== null && bidPrice > 0) {
    exitPriceSource = 'bid';
    grossExitPrice = bidPrice;
  } else if (currentPrice !== null) {
    exitPriceSource = 'price_record';
    grossExitPrice = currentPrice;
  }

  const netExitPrice = grossExitPrice !== null
    ? calcNetExitUnitPrice(grossExitPrice, sellFeeRate)
    : null;
  const netExitValue = netExitPrice !== null ? roundMetric(netExitPrice * totalQuantity) : null;
  const netProfit = netExitValue !== null ? roundMetric(netExitValue - totalCost) : null;
  const netProfitRate = netProfit !== null && totalCost > 0
    ? roundMetric((netProfit / totalCost) * 100)
    : null;

  const unlockedQuantity = roundMetric(input.lock?.unlocked_quantity ?? totalQuantity, 2) || 0;
  const lockedQuantity = roundMetric(input.lock?.locked_quantity ?? 0, 2) || 0;

  const lowBidLiquidity = Boolean(
    bookDate
    && (bidQty === null || bidQty < 3 || bidQty < totalQuantity)
  );

  return {
    sell_fee_rate: sellFeeRate,
    breakeven_price: calcBreakevenSellPrice(avgPrice, sellFeeRate),
    bid_price: bidPrice,
    bid_qty: bidQty,
    ask_price: askPrice,
    ask_qty: askQty,
    book_date: bookDate,
    exit_price_source: exitPriceSource,
    gross_exit_price: grossExitPrice === null ? null : roundMetric(grossExitPrice),
    net_exit_price: netExitPrice === null ? null : roundMetric(netExitPrice),
    net_exit_value: netExitValue,
    net_profit: netProfit,
    net_profit_rate: netProfitRate,
    unlocked_quantity: unlockedQuantity,
    locked_quantity: lockedQuantity,
    next_unlock_at: input.lock?.next_unlock_at ?? null,
    low_bid_liquidity: lowBidLiquidity
  };
};

export const enrichPositionsWithExitLoop = async <T extends {
  id?: unknown;
  category_name?: unknown;
  total_quantity?: unknown;
  total_cost?: unknown;
  avg_price?: unknown;
  current_price?: unknown;
  object_name?: unknown;
  variant_name?: unknown;
}>(db: any, rows: T[], now = new Date()) => {
  const [bookMap, lockMap] = await Promise.all([
    getLatestMarketBookMap(db),
    getPositionLockStatsMap(db, now)
  ]);

  return rows.map((row) => {
    const book = bookMap.get(buildMarketTargetKey(row.category_name, row.object_name, row.variant_name)) || null;
    const lock = lockMap.get(String(row.id)) || null;
    return {
      ...row,
      ...buildPositionExitLoopFields({
        category_name: String(row.category_name || ''),
        total_quantity: toFiniteNumber(row.total_quantity, 0),
        total_cost: toFiniteNumber(row.total_cost, 0),
        avg_price: toFiniteNumber(row.avg_price, 0),
        current_price: row.current_price === null || row.current_price === undefined
          ? null
          : toNullableNumber(row.current_price),
        book,
        lock
      })
    };
  });
};
