import { calcBreakevenSellPrice, getCategorySellFeeRate } from "../constants/tradingFeePolicy";

export type ExitLadderTemplate = "4321" | "64";

export interface ExitLadderInput {
  unitCost: number;
  quantity: number;
  categoryName: string;
  template: ExitLadderTemplate;
}

export interface ExitLadderStep {
  target_price: number;
  plan_quantity: number;
  note: string;
  net_gain_percent: number;
  breakeven_price: number;
}

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const roundQuantity = (value: number) => Number(value.toFixed(2));

export const roundLadderPrice = (price: number): number => {
  const value = toFiniteNumber(price, 0);
  if (!(value > 0)) return 0;
  if (value >= 100) return Math.round(value);
  if (value >= 10) return Number(value.toFixed(1));
  return Number(value.toFixed(2));
};

const allocateIntegerRatios = (total: number, ratios: number[]): number[] => {
  const floors = ratios.map((ratio) => Math.floor(total * ratio));
  let remainder = total - floors.reduce((sum, value) => sum + value, 0);
  const order = ratios
    .map((ratio, index) => ({ index, frac: total * ratio - floors[index] }))
    .sort((left, right) => right.frac - left.frac || left.index - right.index);
  for (let offset = 0; offset < remainder; offset += 1) {
    floors[order[offset % order.length].index] += 1;
  }
  for (let index = 0; index < floors.length; index += 1) {
    if (floors[index] >= 1) continue;
    const donor = floors.findIndex((value, donorIndex) => donorIndex !== index && value > 1);
    if (donor >= 0) {
      floors[donor] -= 1;
      floors[index] = 1;
    }
  }
  return floors;
};

const allocateDecimalRatios = (total: number, ratios: number[]): number[] => {
  const heads = ratios.slice(0, -1).map((ratio) => roundQuantity(total * ratio));
  const last = roundQuantity(total - heads.reduce((sum, value) => sum + value, 0));
  return [...heads, last].filter((value) => value > 0);
};

const buildStep = (
  breakevenPrice: number,
  quantity: number,
  gainPercent: number,
  note: string
): ExitLadderStep => ({
  breakeven_price: breakevenPrice,
  plan_quantity: quantity,
  net_gain_percent: gainPercent,
  target_price: roundLadderPrice(breakevenPrice * (1 + gainPercent / 100)),
  note
});

export const generateExitLadder = (input: ExitLadderInput): ExitLadderStep[] => {
  const unitCost = toFiniteNumber(input.unitCost, 0);
  const quantity = toFiniteNumber(input.quantity, 0);
  const categoryName = String(input.categoryName || "").trim();
  const template = input.template === "64" ? "64" : "4321";
  if (!(unitCost > 0) || !(quantity > 0)) return [];

  const feeRate = getCategorySellFeeRate(categoryName);
  const breakevenPrice = calcBreakevenSellPrice(unitCost, feeRate);
  const integerQuantity = Number.isInteger(quantity);

  if (template === "64") {
    if (integerQuantity) {
      if (quantity === 1) {
        return [buildStep(breakevenPrice, 1, 10, "64短差 · 单只 +10%")];
      }
      const first = Math.max(1, Math.round(quantity * 0.6));
      const second = quantity - first;
      if (second <= 0) {
        return [buildStep(breakevenPrice, quantity, 10, "64短差 · 合并 +10%")];
      }
      return [
        buildStep(breakevenPrice, first, 8, "64短差 · 先跑 +8%"),
        buildStep(breakevenPrice, second, 15, "64短差 · 收尾 +15%")
      ];
    }
    const [first, second] = allocateDecimalRatios(quantity, [0.6, 0.4]);
    if (!second) {
      return [buildStep(breakevenPrice, first || quantity, 10, "64短差 · 合并 +10%")];
    }
    return [
      buildStep(breakevenPrice, first, 8, "64短差 · 先跑 +8%"),
      buildStep(breakevenPrice, second, 15, "64短差 · 收尾 +15%")
    ];
  }

  if (integerQuantity) {
    if (quantity === 1) {
      return [buildStep(breakevenPrice, 1, 15, "A仓单只止盈")];
    }
    if (quantity === 2) {
      return [
        buildStep(breakevenPrice, 1, 12, "4321 · +12%"),
        buildStep(breakevenPrice, 1, 25, "4321 · +25%")
      ];
    }
    if (quantity === 3) {
      return [
        buildStep(breakevenPrice, 1, 10, "4321 · +10%"),
        buildStep(breakevenPrice, 1, 20, "4321 · +20%"),
        buildStep(breakevenPrice, 1, 35, "4321 · +35%")
      ];
    }
    const counts = allocateIntegerRatios(quantity, [0.4, 0.3, 0.2, 0.1]);
    const gains = [10, 18, 28, 40];
    return counts.map((count, index) => (
      buildStep(breakevenPrice, count, gains[index], `4321 · +${gains[index]}%`)
    )).filter((step) => step.plan_quantity > 0);
  }

  const counts = allocateDecimalRatios(quantity, [0.4, 0.3, 0.2, 0.1]);
  const gains = [10, 18, 28, 40];
  return counts.map((count, index) => (
    buildStep(breakevenPrice, count, gains[index] ?? 40, `4321 · +${gains[index] ?? 40}%`)
  ));
};
