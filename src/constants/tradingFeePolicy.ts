/** 品类卖出综合费率：仅卖出侧扣减，买入不加码。 */
export const CATEGORY_SELL_FEE_RATE: Record<string, number> = {
  '泡泡玛特': 0.03,
  'CS2饰品': 0.02,
  '纪念钞': 0.03,
  '宝可梦': 0.03
};

export const getCategorySellFeeRate = (categoryName: string): number => (
  CATEGORY_SELL_FEE_RATE[String(categoryName || '').trim()] ?? 0
);

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

/** 含费保本卖出单价：avgCost / (1 - feeRate)，保留 2 位小数。 */
export const calcBreakevenSellPrice = (avgCostPrice: number, sellFeeRate: number): number => {
  const cost = toFiniteNumber(avgCostPrice, 0);
  const feeRate = toFiniteNumber(sellFeeRate, 0);
  if (cost <= 0) return 0;
  if (!(feeRate > 0) || feeRate >= 1) return Number(cost.toFixed(2));
  return Number((cost / (1 - feeRate)).toFixed(2));
};

/** 扣费后净到手单价：gross * (1 - feeRate)。 */
export const calcNetExitUnitPrice = (grossSellPrice: number, sellFeeRate: number): number => {
  const gross = toFiniteNumber(grossSellPrice, 0);
  const feeRate = toFiniteNumber(sellFeeRate, 0);
  const clampedRate = feeRate > 0 && feeRate < 1 ? feeRate : 0;
  return gross * (1 - clampedRate);
};
