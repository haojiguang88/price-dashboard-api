import { remainingCostSql, tableHasColumn } from "../utils/marketBook";
import { planArchivedFilter } from "../utils/planArchive";

export const CAPITAL_POOL_PREFERENCE_KEY = "trading_capital_pool";
export const CAPITAL_POOL_DEFAULT = {
  total_capital_budget: 100000,
  category_cap_percent: 35
};

const ACTIVE_BUYING_PLAN_MASTER_FILTER = `
  EXISTS (
    SELECT 1
    FROM categories c
    JOIN objects o ON o.category_id = c.id
    WHERE c.name = p.category_name
      AND o.name = p.object_name
      AND COALESCE(c.is_archived, 0) = 0
      AND COALESCE(o.is_archived, 0) = 0
      AND (
        COALESCE(p.variant_name, '') = ''
        OR EXISTS (
          SELECT 1
          FROM variants v
          WHERE v.object_id = o.id
            AND v.name = p.variant_name
            AND COALESCE(v.is_archived, 0) = 0
        )
      )
  )
`;

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const roundMoney = (value: number, digits = 2) => Number(value.toFixed(digits));

const parsePreferenceObject = (raw: unknown): Record<string, unknown> => {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
};

export const normalizeCapitalPoolConfig = (input: unknown) => {
  const source = parsePreferenceObject(input);
  const totalCapitalBudget = toFiniteNumber(
    source.total_capital_budget ?? CAPITAL_POOL_DEFAULT.total_capital_budget,
    CAPITAL_POOL_DEFAULT.total_capital_budget
  );
  const categoryCapPercent = toFiniteNumber(
    source.category_cap_percent ?? CAPITAL_POOL_DEFAULT.category_cap_percent,
    CAPITAL_POOL_DEFAULT.category_cap_percent
  );
  if (!(totalCapitalBudget >= 0)) {
    return { error: "总本金预算必须大于等于 0" as const };
  }
  if (categoryCapPercent < 5 || categoryCapPercent > 100) {
    return { error: "单赛道警戒百分比必须在 5 到 100 之间" as const };
  }
  return {
    config: {
      total_capital_budget: roundMoney(totalCapitalBudget),
      category_cap_percent: roundMoney(categoryCapPercent, 1)
    }
  };
};

export const readCapitalPoolConfig = async (db: any) => {
  const row = await db.get(
    `SELECT preference_value
     FROM user_preferences
     WHERE user_key = 'default' AND preference_key = ?`,
    [CAPITAL_POOL_PREFERENCE_KEY]
  );
  const normalized = normalizeCapitalPoolConfig(row?.preference_value);
  return normalized.config || { ...CAPITAL_POOL_DEFAULT };
};

export const saveCapitalPoolConfig = async (
  db: any,
  input: unknown
) => {
  const normalized = normalizeCapitalPoolConfig(input);
  if (normalized.error || !normalized.config) {
    return { error: normalized.error || "资金水位配置无效" };
  }
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO user_preferences
       (user_key, preference_key, preference_value, created_at, updated_at)
     VALUES ('default', ?, ?, ?, ?)
     ON CONFLICT(user_key, preference_key)
     DO UPDATE SET preference_value = excluded.preference_value, updated_at = excluded.updated_at`,
    [CAPITAL_POOL_PREFERENCE_KEY, JSON.stringify(normalized.config), now, now]
  );
  return { config: normalized.config };
};

const pendingBuyPlanAmountFromBatches = (rawBatches: unknown) => {
  if (typeof rawBatches !== "string" || !rawBatches.trim()) return 0;
  try {
    const parsed = JSON.parse(rawBatches);
    if (!Array.isArray(parsed)) return 0;
    return parsed.reduce((sum: number, batch: any) => {
      const planQuantity = toFiniteNumber(batch?.plan_quantity, 0);
      const completedQuantity = toFiniteNumber(batch?.completed_quantity, 0);
      const remaining = Math.max(0, planQuantity - completedQuantity);
      const targetPrice = toFiniteNumber(batch?.target_price, 0);
      return sum + remaining * targetPrice;
    }, 0);
  } catch {
    return 0;
  }
};

export const getCapitalPoolSnapshot = async (db: any) => {
  const config = await readCapitalPoolConfig(db);
  const hasBuyFee = await tableHasColumn(db, "position_batches", "buy_fee");
  const costExpr = hasBuyFee
    ? remainingCostSql("pb")
    : "SUM(pb.batch_price * pb.remaining_quantity)";

  const occupiedRow = await db.get(
    `SELECT COALESCE(${costExpr}, 0) AS occupied_cost
     FROM position_batches pb
     WHERE pb.remaining_quantity > 0`
  );
  const occupiedCost = roundMoney(toFiniteNumber(occupiedRow?.occupied_cost, 0));
  const availableCash = roundMoney(config.total_capital_budget - occupiedCost);
  const occupiedPercent = config.total_capital_budget > 0
    ? roundMoney((occupiedCost / config.total_capital_budget) * 100, 1)
    : 0;

  const categoryRows = await db.all(
    `SELECT
       p.category_name AS category_name,
       COALESCE(${costExpr}, 0) AS occupied_cost
     FROM position_batches pb
     JOIN positions p ON p.id = pb.position_id
     WHERE pb.remaining_quantity > 0
     GROUP BY p.category_name
     ORDER BY occupied_cost DESC`
  );
  const categoryBreakdown = (categoryRows || []).map((row: any) => {
    const categoryOccupied = roundMoney(toFiniteNumber(row.occupied_cost, 0));
    const budgetPercent = config.total_capital_budget > 0
      ? roundMoney((categoryOccupied / config.total_capital_budget) * 100, 1)
      : 0;
    return {
      category_name: String(row.category_name || ""),
      occupied_cost: categoryOccupied,
      budget_percent: budgetPercent,
      is_over_cap: budgetPercent > config.category_cap_percent
    };
  });

  const buyingPlans = await db.all(
    `SELECT p.batches, p.target_price, p.plan_quantity
     FROM buying_plans p
     WHERE p.status IN ('pending', 'in_progress')
       AND ${planArchivedFilter("p")}
       AND ${ACTIVE_BUYING_PLAN_MASTER_FILTER}`
  );
  const pendingBuyPlanAmount = roundMoney((buyingPlans || []).reduce((sum: number, plan: any) => {
    const fromBatches = pendingBuyPlanAmountFromBatches(plan.batches);
    if (fromBatches > 0) return sum + fromBatches;
    return sum + toFiniteNumber(plan.plan_quantity, 0) * toFiniteNumber(plan.target_price, 0);
  }, 0));

  const profitRow = await db.get("SELECT COALESCE(SUM(profit), 0) AS realized_net_profit FROM sell_records");
  const realizedNetProfit = roundMoney(toFiniteNumber(profitRow?.realized_net_profit, 0));

  return {
    total_capital_budget: config.total_capital_budget,
    category_cap_percent: config.category_cap_percent,
    occupied_cost: occupiedCost,
    available_cash: availableCash,
    occupied_percent: occupiedPercent,
    pending_buy_plan_amount: pendingBuyPlanAmount,
    is_plan_over_cash: pendingBuyPlanAmount > Math.max(0, availableCash),
    realized_net_profit: realizedNetProfit,
    category_breakdown: categoryBreakdown
  };
};
