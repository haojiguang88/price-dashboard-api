import { calcBatchUnitCost, tableHasColumn } from "../utils/marketBook";
import { generateExitLadder, type ExitLadderTemplate } from "../utils/exitLadderGenerator";
import { planArchivedFilter } from "../utils/planArchive";
import { validateActiveMasterTargetByNames } from "../utils/masterData";

interface PlanBatch {
  id: string;
  target_price: number;
  plan_quantity: number;
  completed_quantity: number;
  remaining_quantity: number;
  amount: number;
  status: string;
  note: string;
}

export interface AutoSellingPlanInput {
  enabled?: boolean;
  mode?: "merge" | "create";
  template?: ExitLadderTemplate;
  batches?: Array<{ target_price: number; plan_quantity: number; note?: string }>;
}

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const roundNumber = (value: number) => Math.round(value * 10000) / 10000;

const deriveBatchStatus = (completedQuantity: number, planQuantity: number): string => {
  if (completedQuantity <= 0) return "pending";
  if (completedQuantity >= planQuantity) return "completed";
  return "in_progress";
};

const summarizeBatches = (batches: PlanBatch[]) => {
  const planQuantity = batches.reduce((sum, batch) => sum + batch.plan_quantity, 0);
  const totalAmount = batches.reduce((sum, batch) => sum + batch.amount, 0);
  const completedQuantity = batches.reduce((sum, batch) => sum + batch.completed_quantity, 0);
  const remainingQuantity = batches.reduce((sum, batch) => sum + batch.remaining_quantity, 0);
  const weightedTargetPrice = planQuantity > 0 ? totalAmount / planQuantity : 0;
  const progressPercent = planQuantity > 0 ? (completedQuantity / planQuantity) * 100 : 0;
  return {
    target_price: roundNumber(weightedTargetPrice),
    plan_quantity: roundNumber(planQuantity),
    total_amount: roundNumber(totalAmount),
    completed_quantity: roundNumber(completedQuantity),
    remaining_quantity: roundNumber(remainingQuantity),
    progress_percent: roundNumber(progressPercent),
    batch_count: batches.length
  };
};

const derivePlanStatus = (batches: PlanBatch[], currentStatus?: string): string => {
  if (currentStatus === "cancelled") return "cancelled";
  const summary = summarizeBatches(batches);
  if (summary.completed_quantity <= 0) return currentStatus === "in_progress" ? "in_progress" : "pending";
  if (summary.remaining_quantity <= 0) return "completed";
  return "in_progress";
};

const parseStoredBatches = (plan: any): PlanBatch[] => {
  if (plan?.batches) {
    try {
      const parsed = JSON.parse(plan.batches);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, index: number) => {
          const planQuantity = roundNumber(toFiniteNumber(item.plan_quantity, 0));
          const completedQuantity = roundNumber(Math.min(
            Math.max(0, toFiniteNumber(item.completed_quantity, 0)),
            planQuantity
          ));
          return {
            id: item.id ? String(item.id) : `batch-${Date.now()}-${index + 1}`,
            target_price: roundNumber(toFiniteNumber(item.target_price, 0)),
            plan_quantity: planQuantity,
            completed_quantity: completedQuantity,
            remaining_quantity: roundNumber(Math.max(0, planQuantity - completedQuantity)),
            amount: roundNumber(toFiniteNumber(item.target_price, 0) * toFiniteNumber(item.plan_quantity, 0)),
            status: deriveBatchStatus(completedQuantity, planQuantity),
            note: item.note ? String(item.note) : ""
          };
        }).filter((batch: PlanBatch) => batch.plan_quantity > 0 && batch.target_price > 0);
      }
    } catch {
      // fall through
    }
  }
  const planQuantity = roundNumber(toFiniteNumber(plan?.plan_quantity, 0));
  const completedQuantity = roundNumber(toFiniteNumber(plan?.completed_quantity, 0));
  if (!(planQuantity > 0) || !(toFiniteNumber(plan?.target_price, 0) > 0)) return [];
  return [{
    id: `batch-${plan?.id || "legacy"}-1`,
    target_price: roundNumber(toFiniteNumber(plan.target_price, 0)),
    plan_quantity: planQuantity,
    completed_quantity: completedQuantity,
    remaining_quantity: roundNumber(Math.max(0, planQuantity - completedQuantity)),
    amount: roundNumber(toFiniteNumber(plan.target_price, 0) * planQuantity),
    status: deriveBatchStatus(completedQuantity, planQuantity),
    note: ""
  }];
};

const insertPlanExecutionEvent = async (
  db: any,
  kind: "buying" | "selling",
  planId: string | number,
  statusFrom: string,
  statusTo: string,
  reasonCode: string,
  reasonText: string,
  createdAt: string
) => {
  await db.run(
    `INSERT INTO plan_execution_events
       (plan_type, plan_id, status_from, status_to, reason_code, reason_text, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [kind, planId, statusFrom || "", statusTo, reasonCode, reasonText, "", createdAt]
  );
};

export const refreshPositionAggregate = async (
  db: any,
  positionId: number | string,
  now = new Date().toISOString()
) => {
  const hasBuyFee = await tableHasColumn(db, "position_batches", "buy_fee");
  const costExpr = hasBuyFee
    ? "SUM(remaining_quantity * (batch_price + CASE WHEN batch_quantity > 0 THEN COALESCE(buy_fee, 0) / batch_quantity ELSE 0 END))"
    : "SUM(batch_price * remaining_quantity)";
  const summary = await db.get(
    `SELECT
       COALESCE(SUM(remaining_quantity), 0) AS total_quantity,
       COALESCE(${costExpr}, 0) AS total_cost
     FROM position_batches
     WHERE position_id = ? AND remaining_quantity > 0`,
    [positionId]
  );
  const totalQuantity = toFiniteNumber(summary?.total_quantity, 0);
  const totalCost = toFiniteNumber(summary?.total_cost, 0);
  const avgPrice = totalQuantity > 0 ? totalCost / totalQuantity : 0;
  await db.run(
    "UPDATE positions SET total_quantity = ?, total_cost = ?, avg_price = ?, updated_at = ? WHERE id = ?",
    [totalQuantity, totalCost, avgPrice, now, positionId]
  );
};

const persistSellingPlanBatches = async (
  db: any,
  planId: number | string,
  batches: PlanBatch[],
  currentStatus: string,
  now: string
) => {
  const summary = summarizeBatches(batches);
  const nextStatus = derivePlanStatus(batches, currentStatus);
  await db.run(
    `UPDATE selling_plans
     SET target_price = ?, plan_quantity = ?, total_amount = ?, status = ?, batches = ?, updated_at = ?
     WHERE id = ?`,
    [
      summary.target_price,
      summary.plan_quantity,
      summary.total_amount,
      nextStatus,
      JSON.stringify(batches),
      now,
      planId
    ]
  );
  return nextStatus;
};

export const applyAutoSellingPlan = async (
  db: any,
  input: {
    categoryName: string;
    objectName: string;
    variantName: string;
    unitCost: number;
    quantity: number;
    auto?: AutoSellingPlanInput | null;
    now: string;
  }
): Promise<number | null> => {
  if (!input.auto?.enabled) return null;
  const template: ExitLadderTemplate = input.auto.template === "64" ? "64" : "4321";
  const rawBatches = Array.isArray(input.auto.batches) && input.auto.batches.length > 0
    ? input.auto.batches
    : generateExitLadder({
      unitCost: input.unitCost,
      quantity: input.quantity,
      categoryName: input.categoryName,
      template
    });
  const newBatches: PlanBatch[] = rawBatches
    .map((item, index) => {
      const planQuantity = roundNumber(toFiniteNumber(item.plan_quantity, 0));
      const targetPrice = roundNumber(toFiniteNumber(item.target_price, 0));
      if (!(planQuantity > 0) || !(targetPrice > 0)) return null;
      return {
        id: `batch-${Date.now()}-${index + 1}`,
        target_price: targetPrice,
        plan_quantity: planQuantity,
        completed_quantity: 0,
        remaining_quantity: planQuantity,
        amount: roundNumber(targetPrice * planQuantity),
        status: "pending",
        note: item.note ? String(item.note) : ""
      };
    })
    .filter((item): item is PlanBatch => Boolean(item));
  if (newBatches.length === 0) return null;

  const existing = input.auto.mode === "create"
    ? null
    : await db.get(
      `SELECT * FROM selling_plans p
       WHERE p.category_name = ? AND p.object_name = ? AND COALESCE(p.variant_name, '') = ?
         AND p.status IN ('pending', 'in_progress')
         AND ${planArchivedFilter("p")}
       ORDER BY datetime(REPLACE(p.created_at, 'T', ' ')) ASC, p.id ASC
       LIMIT 1`,
      [input.categoryName, input.objectName, input.variantName || ""]
    );

  if (existing) {
    const merged = [...parseStoredBatches(existing), ...newBatches];
    await persistSellingPlanBatches(db, existing.id, merged, existing.status, input.now);
    return Number(existing.id);
  }

  const summary = summarizeBatches(newBatches);
  const insertResult = await db.run(
    `INSERT INTO selling_plans (
       plan_name, category_name, object_name, variant_name, target_price, plan_quantity, total_amount,
       note, track, type, market_type_preset, annual_plan_item_id, status, batches, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `${input.objectName} 卖出阶梯`,
      input.categoryName,
      input.objectName,
      input.variantName || "",
      summary.target_price,
      summary.plan_quantity,
      summary.total_amount,
      "建仓同步生成",
      null,
      "auto_exit_ladder",
      "standard",
      null,
      "pending",
      JSON.stringify(newBatches),
      input.now,
      input.now
    ]
  );
  return Number(insertResult.lastID);
};

export const insertPositionBatchWithOptionalPlanLink = async (
  db: any,
  input: {
    positionId: number | string;
    batchPrice: number;
    batchQuantity: number;
    batchCost: number;
    batchDate: string;
    note?: string | null;
    unlockAt?: string | null;
    buyFee: number;
    sourceBuyingPlanId?: number | string | null;
    sourceBuyingBatchId?: string | null;
    now: string;
  }
) => {
  const hasSourcePlan = await tableHasColumn(db, "position_batches", "source_buying_plan_id");
  const hasSourceBatch = await tableHasColumn(db, "position_batches", "source_buying_batch_id");
  if (hasSourcePlan && hasSourceBatch) {
    const result = await db.run(
      `INSERT INTO position_batches
         (position_id, batch_price, batch_quantity, batch_cost, remaining_quantity, batch_date, note, unlock_at, buy_fee,
          source_buying_plan_id, source_buying_batch_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.positionId,
        input.batchPrice,
        input.batchQuantity,
        input.batchCost,
        input.batchQuantity,
        input.batchDate,
        input.note || null,
        input.unlockAt || null,
        input.buyFee,
        input.sourceBuyingPlanId ?? null,
        input.sourceBuyingBatchId || null,
        input.now,
        input.now
      ]
    );
    return Number(result.lastID);
  }
  const result = await db.run(
    `INSERT INTO position_batches
       (position_id, batch_price, batch_quantity, batch_cost, remaining_quantity, batch_date, note, unlock_at, buy_fee, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.positionId,
      input.batchPrice,
      input.batchQuantity,
      input.batchCost,
      input.batchQuantity,
      input.batchDate,
      input.note || null,
      input.unlockAt || null,
      input.buyFee,
      input.now,
      input.now
    ]
  );
  return Number(result.lastID);
};

export const findOrCreatePosition = async (
  db: any,
  categoryName: string,
  objectName: string,
  variantName: string,
  now: string
) => {
  let position = await db.get(
    "SELECT * FROM positions WHERE category_name = ? AND object_name = ? AND variant_name = ?",
    [categoryName, objectName, variantName || ""]
  );
  if (!position) {
    const result = await db.run(
      "INSERT INTO positions (category_name, object_name, variant_name, total_quantity, total_cost, avg_price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [categoryName, objectName, variantName || "", 0, 0, 0, now, now]
    );
    position = { id: result.lastID, category_name: categoryName, object_name: objectName, variant_name: variantName || "" };
  }
  return position;
};

const fillBuyingPlanBatches = (batches: PlanBatch[], fillQuantity: number, preferredBatchId?: string | null) => {
  let remaining = roundNumber(Math.max(0, fillQuantity));
  const startIndex = preferredBatchId
    ? batches.findIndex((batch) => batch.id === preferredBatchId)
    : 0;
  const orderedIndexes = [
    ...batches.map((_, index) => index).slice(Math.max(0, startIndex)),
    ...batches.map((_, index) => index).slice(0, Math.max(0, startIndex))
  ];
  for (const index of orderedIndexes) {
    if (remaining <= 0) break;
    const batch = batches[index];
    const room = roundNumber(Math.max(0, batch.plan_quantity - batch.completed_quantity));
    if (room <= 0) continue;
    const take = Math.min(room, remaining);
    batch.completed_quantity = roundNumber(batch.completed_quantity + take);
    batch.remaining_quantity = roundNumber(batch.plan_quantity - batch.completed_quantity);
    batch.status = deriveBatchStatus(batch.completed_quantity, batch.plan_quantity);
    remaining = roundNumber(remaining - take);
  }
  return remaining;
};

export const executeBuyingPlanToPosition = async (
  db: any,
  planId: string | number,
  body: {
    plan_batch_id?: string;
    actual_price: number;
    actual_quantity: number;
    batch_date: string;
    buy_fee?: number;
    unlock_at?: string | null;
    note?: string;
    auto_selling_plan?: AutoSellingPlanInput;
  }
) => {
  const plan = await db.get("SELECT * FROM buying_plans WHERE id = ?", [planId]);
  if (!plan) {
    const error = new Error("买入计划不存在") as Error & { status?: number };
    error.status = 404;
    throw error;
  }
  if (Number(plan.is_archived) === 1) {
    const error = new Error("已归档的买入计划不可入仓，请先恢复") as Error & { status?: number };
    error.status = 409;
    throw error;
  }
  const master = await validateActiveMasterTargetByNames(
    db,
    plan.category_name,
    plan.object_name,
    plan.variant_name
  );
  if (!master.ok) {
    const error = new Error(master.message) as Error & { status?: number };
    error.status = 400;
    throw error;
  }

  const now = new Date().toISOString();
  const actualPrice = toFiniteNumber(body.actual_price, 0);
  const actualQuantity = toFiniteNumber(body.actual_quantity, 0);
  const buyFee = toFiniteNumber(body.buy_fee, 0);
  const batchDate = String(body.batch_date || "").trim();
  const position = await findOrCreatePosition(
    db,
    master.target.category_name,
    master.target.object_name,
    master.target.variant_name,
    now
  );
  const batchCost = actualPrice * actualQuantity + buyFee;
  const positionBatchId = await insertPositionBatchWithOptionalPlanLink(db, {
    positionId: position.id,
    batchPrice: actualPrice,
    batchQuantity: actualQuantity,
    batchCost,
    batchDate,
    note: body.note || `买入计划#${plan.id}成交入仓`,
    unlockAt: body.unlock_at || null,
    buyFee,
    sourceBuyingPlanId: plan.id,
    sourceBuyingBatchId: body.plan_batch_id || null,
    now
  });
  await refreshPositionAggregate(db, position.id, now);

  const batches = parseStoredBatches(plan);
  fillBuyingPlanBatches(batches, actualQuantity, body.plan_batch_id || null);
  const summary = summarizeBatches(batches);
  const statusFrom = plan.status;
  const statusTo = derivePlanStatus(batches, plan.status);
  await db.run(
    `UPDATE buying_plans
     SET target_price = ?, plan_quantity = ?, total_amount = ?, status = ?, batches = ?, updated_at = ?
     WHERE id = ?`,
    [
      summary.target_price,
      summary.plan_quantity,
      summary.total_amount,
      statusTo,
      JSON.stringify(batches),
      now,
      plan.id
    ]
  );
  await insertPlanExecutionEvent(
    db,
    "buying",
    plan.id,
    statusFrom,
    statusTo,
    "executed_to_position",
    "录入实盘成交并入仓",
    now
  );

  const unitCost = calcBatchUnitCost(actualPrice, actualQuantity, buyFee);
  const sellingPlanId = await applyAutoSellingPlan(db, {
    categoryName: master.target.category_name,
    objectName: master.target.object_name,
    variantName: master.target.variant_name,
    unitCost,
    quantity: actualQuantity,
    auto: body.auto_selling_plan,
    now
  });

  return {
    position_id: Number(position.id),
    position_batch_id: positionBatchId,
    buying_plan_id: Number(plan.id),
    buying_plan_status: statusTo,
    selling_plan_id: sellingPlanId
  };
};

export const syncSellToSellingPlan = async (
  db: any,
  input: {
    categoryName: string;
    objectName: string;
    variantName: string;
    sellQuantity: number;
    sellingPlanId?: number | string | null;
    sellingBatchId?: string | null;
    now: string;
  }
) => {
  let plan = null;
  if (input.sellingPlanId) {
    plan = await db.get(
      `SELECT * FROM selling_plans p
       WHERE p.id = ?
         AND p.category_name = ? AND p.object_name = ? AND COALESCE(p.variant_name, '') = ?
         AND p.status IN ('pending', 'in_progress')
         AND ${planArchivedFilter("p")}`,
      [input.sellingPlanId, input.categoryName, input.objectName, input.variantName || ""]
    );
  }
  if (!plan) {
    plan = await db.get(
      `SELECT * FROM selling_plans p
       WHERE p.category_name = ? AND p.object_name = ? AND COALESCE(p.variant_name, '') = ?
         AND p.status IN ('pending', 'in_progress')
         AND ${planArchivedFilter("p")}
       ORDER BY datetime(REPLACE(p.created_at, 'T', ' ')) ASC, p.id ASC
       LIMIT 1`,
      [input.categoryName, input.objectName, input.variantName || ""]
    );
  }
  if (!plan) {
    return { selling_plan_id: null, selling_batch_id: null };
  }

  const batches = parseStoredBatches(plan);
  let remaining = roundNumber(Math.max(0, input.sellQuantity));
  const sorted = batches.slice().sort((left, right) => left.target_price - right.target_price);
  if (input.sellingBatchId) {
    const preferred = sorted.filter((batch) => batch.id === input.sellingBatchId);
    const rest = sorted.filter((batch) => batch.id !== input.sellingBatchId);
    sorted.splice(0, sorted.length, ...preferred, ...rest);
  }
  let firstBatchId: string | null = null;
  for (const batch of sorted) {
    if (remaining <= 0) break;
    const room = roundNumber(Math.max(0, batch.plan_quantity - batch.completed_quantity));
    if (room <= 0) continue;
    const take = Math.min(room, remaining);
    batch.completed_quantity = roundNumber(batch.completed_quantity + take);
    batch.remaining_quantity = roundNumber(batch.plan_quantity - batch.completed_quantity);
    batch.status = deriveBatchStatus(batch.completed_quantity, batch.plan_quantity);
    remaining = roundNumber(remaining - take);
    if (!firstBatchId) firstBatchId = batch.id;
  }

  const statusFrom = plan.status;
  const statusTo = await persistSellingPlanBatches(db, plan.id, batches, plan.status, input.now);
  await insertPlanExecutionEvent(
    db,
    "selling",
    plan.id,
    statusFrom,
    statusTo,
    "position_sell_synced",
    "持仓卖出同步核销卖出计划",
    input.now
  );
  return {
    selling_plan_id: Number(plan.id),
    selling_batch_id: firstBatchId
  };
};
