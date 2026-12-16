import express from 'express';
import getDb from '../config/database';
import {
  annualPlanLinkJoins,
  annualPlanLinkSelectFields,
  serializeAnnualPlanLink,
  validateOptionalAnnualPlanItemLink
} from '../utils/annualPlanLinks';
import { validateActiveMasterTargetByNames } from '../utils/masterData';
import { parseIncludeArchivedPlans, planArchivedFilter, setPlanArchived, type PlanArchiveTable } from '../utils/planArchive';
import { getLatestMarketBookMap, buildMarketTargetKey } from '../utils/marketBook';
import {
  attachPlanMarketContexts,
  isAlertTriggerState
} from '../utils/planMarketContext';
import { executeBuyingPlanToPosition } from '../services/planPositionLoop';
import { isValidDateOnly, validateOptionalDateOnlyOrLocalDateTime } from '../utils/dateValidation';

const router = express.Router();

type PlanKind = 'buying' | 'selling';

interface PlanConfig {
  kind: PlanKind;
  endpoint: string;
  tableName: PlanArchiveTable;
  label: string;
}

interface PlanBatchInput {
  id?: string;
  target_price?: number | string;
  plan_quantity?: number | string;
  completed_quantity?: number | string;
  note?: string;
}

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

interface PlanExecutionEventInput {
  reason_code?: string;
  reason_text?: string;
  note?: string;
}

const validStatuses = ['pending', 'in_progress', 'completed', 'cancelled'];

/** Plans whose category/object/variant master data is still active (not archived). */
const ACTIVE_PLAN_MASTER_FILTER = `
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

const planConfigs: PlanConfig[] = [
  { kind: 'buying', endpoint: 'buying-plans', tableName: 'buying_plans', label: '买入计划' },
  { kind: 'selling', endpoint: 'selling-plans', tableName: 'selling_plans', label: '卖出计划' }
];

const toNumber = (value: unknown): number => {
  if (value === null || value === undefined || value === '') return 0;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : NaN;
};

const roundNumber = (value: number): number => Math.round(value * 10000) / 10000;

const deriveBatchStatus = (completedQuantity: number, planQuantity: number): string => {
  if (completedQuantity <= 0) return 'pending';
  if (completedQuantity >= planQuantity) return 'completed';
  return 'in_progress';
};

const normalizeBatches = (
  rawBatches: unknown,
  fallbackPrice: unknown,
  fallbackQuantity: unknown,
  fallbackStatus = 'pending'
): { batches: PlanBatch[]; error?: string } => {
  const inputBatches = Array.isArray(rawBatches) && rawBatches.length > 0
    ? rawBatches as PlanBatchInput[]
    : [{
        id: undefined,
        target_price: fallbackPrice,
        plan_quantity: fallbackQuantity,
        completed_quantity: fallbackStatus === 'completed' ? fallbackQuantity : 0,
        note: ''
      } as PlanBatchInput];

  if (!inputBatches.length) {
    return { batches: [], error: '至少需要 1 个计划批次' };
  }

  const batches: PlanBatch[] = [];
  for (let index = 0; index < inputBatches.length; index += 1) {
    const item = inputBatches[index] || {};
    const targetPrice = toNumber(item.target_price);
    const planQuantity = toNumber(item.plan_quantity);
    const completedQuantity = toNumber(item.completed_quantity);

    if (!Number.isFinite(targetPrice) || targetPrice <= 0) {
      return { batches: [], error: `第 ${index + 1} 个批次的目标价格必须大于 0` };
    }
    if (!Number.isFinite(planQuantity) || planQuantity <= 0) {
      return { batches: [], error: `第 ${index + 1} 个批次的计划数量必须大于 0` };
    }
    if (!Number.isFinite(completedQuantity) || completedQuantity < 0) {
      return { batches: [], error: `第 ${index + 1} 个批次的已完成数量不能小于 0` };
    }
    if (completedQuantity > planQuantity) {
      return { batches: [], error: `第 ${index + 1} 个批次的已完成数量不能超过计划数量` };
    }

    const normalizedCompleted = roundNumber(completedQuantity);
    const normalizedQuantity = roundNumber(planQuantity);
    batches.push({
      id: item.id ? String(item.id) : `batch-${Date.now()}-${index + 1}`,
      target_price: roundNumber(targetPrice),
      plan_quantity: normalizedQuantity,
      completed_quantity: normalizedCompleted,
      remaining_quantity: roundNumber(normalizedQuantity - normalizedCompleted),
      amount: roundNumber(targetPrice * planQuantity),
      status: deriveBatchStatus(normalizedCompleted, normalizedQuantity),
      note: item.note ? String(item.note) : ''
    });
  }

  return { batches };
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

const derivePlanStatus = (batches: PlanBatch[], currentStatus?: string, requestedStatus?: string): string => {
  if (requestedStatus === 'cancelled') return 'cancelled';
  if (requestedStatus && requestedStatus !== 'in_progress') return requestedStatus;
  if (currentStatus === 'cancelled' && !requestedStatus) return 'cancelled';

  const summary = summarizeBatches(batches);
  if (summary.completed_quantity <= 0) return requestedStatus === 'in_progress' ? 'in_progress' : 'pending';
  if (summary.remaining_quantity <= 0) return 'completed';
  return 'in_progress';
};

const parseStoredBatches = (plan: any): PlanBatch[] => {
  if (plan?.batches) {
    try {
      const parsed = JSON.parse(plan.batches);
      const normalized = normalizeBatches(parsed, plan.target_price, plan.plan_quantity, plan.status);
      if (!normalized.error && normalized.batches.length > 0) {
        return normalized.batches;
      }
    } catch (error) {
      console.warn('Failed to parse plan batches, falling back to legacy fields:', error);
    }
  }

  const fallback = normalizeBatches([], plan?.target_price, plan?.plan_quantity, plan?.status);
  return fallback.batches;
};

const normalizeStatusEventInput = (value: unknown): string => String(value ?? '').trim();

const getPlanExecutionEvents = async (db: any, kind: PlanKind, planId: string | number) => {
  const rows = await db.all(
    `SELECT id, plan_type, plan_id, status_from, status_to, reason_code, reason_text, note, created_at
     FROM plan_execution_events
     WHERE plan_type = ? AND plan_id = ?
     ORDER BY created_at DESC, id DESC`,
    [kind, planId]
  );

  return rows.map((row: any) => ({
    id: String(row.id),
    plan_type: row.plan_type,
    plan_id: String(row.plan_id),
    status_from: row.status_from || '',
    status_to: row.status_to,
    reason_code: row.reason_code || '',
    reason_text: row.reason_text || '',
    note: row.note || '',
    created_at: row.created_at
  }));
};

const insertPlanExecutionEvent = async (
  db: any,
  kind: PlanKind,
  planId: string | number,
  statusFrom: string,
  statusTo: string,
  input: PlanExecutionEventInput,
  createdAt: string
) => {
  const reasonCode = normalizeStatusEventInput(input.reason_code);
  const reasonText = normalizeStatusEventInput(input.reason_text);
  const note = normalizeStatusEventInput(input.note);

  const result = await db.run(
    `INSERT INTO plan_execution_events
       (plan_type, plan_id, status_from, status_to, reason_code, reason_text, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [kind, planId, statusFrom || '', statusTo, reasonCode, reasonText, note, createdAt]
  );

  return {
    id: String(result.lastID),
    plan_type: kind,
    plan_id: String(planId),
    status_from: statusFrom || '',
    status_to: statusTo,
    reason_code: reasonCode,
    reason_text: reasonText,
    note,
    created_at: createdAt
  };
};

const serializePlan = (plan: any, kind: PlanKind) => {
  const batches = parseStoredBatches(plan);
  const summary = summarizeBatches(batches);

  return {
    id: String(plan.id),
    plan_name: plan.plan_name,
    category_name: plan.category_name,
    object_name: plan.object_name,
    variant_name: plan.variant_name || '',
    plan_type: kind,
    target_price: summary.target_price,
    plan_quantity: summary.plan_quantity,
    total_amount: summary.total_amount,
    completed_quantity: summary.completed_quantity,
    remaining_quantity: summary.remaining_quantity,
    progress_percent: summary.progress_percent,
    batch_count: summary.batch_count,
    batches,
    status: plan.status,
    note: plan.note || '',
    track: plan.track,
    type: plan.type,
    market_type_preset: plan.market_type_preset,
    annual_plan_item_id: plan.annual_plan_item_id ? String(plan.annual_plan_item_id) : '',
    annual_plan_item: serializeAnnualPlanLink(plan),
    is_archived: Number(plan.is_archived || 0) === 1,
    archived_at: plan.archived_at || null,
    created_at: plan.created_at,
    updated_at: plan.updated_at
  };
};

const buildPriceKey = (categoryName: unknown, objectName: unknown, variantName: unknown) => [
  String(categoryName || '').trim(),
  String(objectName || '').trim(),
  String(variantName || '').trim()
].join('|');

const getLatestPriceMap = async (db: any) => {
  const rows = await db.all(`
    SELECT category, object_name, COALESCE(variant, '') AS variant_name, price, date, source, created_at, id
    FROM price_records
    WHERE price IS NOT NULL
    ORDER BY date DESC, created_at DESC, id DESC
  `);
  const map = new Map<string, any>();
  for (const row of rows) {
    const key = buildPriceKey(row.category, row.object_name, row.variant_name);
    if (!map.has(key)) {
      map.set(key, {
        price: roundNumber(Number(row.price)),
        date: row.date,
        source: row.source || '',
        created_at: row.created_at,
        id: row.id
      });
    }
  }
  return map;
};

const getBuyingPlanPriceAlerts = async (db: any) => {
  const plans = await db.all(`
    SELECT p.*, ${annualPlanLinkSelectFields}
    FROM buying_plans p
    ${annualPlanLinkJoins('p')}
    WHERE p.status IN ('pending', 'in_progress')
      AND ${planArchivedFilter('p')}
      AND ${ACTIVE_PLAN_MASTER_FILTER}
    ORDER BY p.updated_at DESC, p.id DESC
  `);
  const [latestPriceMap, bookMap] = await Promise.all([
    getLatestPriceMap(db),
    getLatestMarketBookMap(db)
  ]);

  return plans
    .map((plan: any) => {
      const latestPrice = latestPriceMap.get(buildPriceKey(plan.category_name, plan.object_name, plan.variant_name));
      const book = bookMap.get(buildMarketTargetKey(plan.category_name, plan.object_name, plan.variant_name));
      const askPrice = book?.ask_price ?? null;
      const referencePrice = askPrice !== null && askPrice > 0
        ? askPrice
        : (latestPrice && Number.isFinite(latestPrice.price) ? latestPrice.price : null);
      if (referencePrice === null) return null;

      const batches = parseStoredBatches(plan)
        .filter(batch => batch.status !== 'completed' && batch.remaining_quantity > 0);
      const reachedBatches = batches.filter(batch => referencePrice <= batch.target_price);
      if (reachedBatches.length === 0) return null;

      const bestBatch = reachedBatches
        .slice()
        .sort((a, b) => (referencePrice - a.target_price) - (referencePrice - b.target_price))[0];
      const targetPrice = bestBatch.target_price;
      const gapAmount = roundNumber(referencePrice - targetPrice);
      const gapPercent = targetPrice > 0 ? roundNumber((gapAmount / targetPrice) * 100) : 0;
      const targetLabel = [
        plan.category_name,
        plan.object_name,
        plan.variant_name || ''
      ].filter(Boolean).join(' / ');

      return {
        id: String(plan.id),
        plan_name: plan.plan_name,
        category_name: plan.category_name,
        object_name: plan.object_name,
        variant_name: plan.variant_name || '',
        target_label: targetLabel,
        target_price: targetPrice,
        current_price: referencePrice,
        price_date: book?.book_date || latestPrice?.date || null,
        price_source: askPrice !== null && askPrice > 0 ? 'ask' : (latestPrice?.source || ''),
        ask_price: askPrice,
        gap_amount: gapAmount,
        gap_percent: gapPercent,
        plan_quantity: roundNumber(bestBatch.plan_quantity),
        remaining_quantity: roundNumber(bestBatch.remaining_quantity),
        batch_id: bestBatch.id,
        batch_count: batches.length,
        status: plan.status,
        note: plan.note || '',
        annual_plan_item_id: plan.annual_plan_item_id ? String(plan.annual_plan_item_id) : '',
        annual_plan_item: serializeAnnualPlanLink(plan),
        updated_at: plan.updated_at
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => {
      const percentDiff = a.gap_percent - b.gap_percent;
      if (percentDiff !== 0) return percentDiff;
      return new Date(b.price_date || b.updated_at).getTime() - new Date(a.price_date || a.updated_at).getTime();
    });
};

const buildPlanPayload = async (db: any, reqBody: any, existingPlan?: any) => {
  const {
    plan_name,
    category_name,
    object_name,
    variant_name,
    target_price,
    plan_quantity,
    note
  } = reqBody;

  if (!plan_name || !category_name || !object_name) {
    return { error: '缺少必填字段: plan_name, category_name, object_name' };
  }

  const requestedStatus = reqBody.status ? String(reqBody.status) : undefined;
  if (requestedStatus && !validStatuses.includes(requestedStatus)) {
    return { error: '无效的计划状态' };
  }

  const normalizedBatches = normalizeBatches(reqBody.batches, target_price, plan_quantity, existingPlan?.status || 'pending');
  if (normalizedBatches.error) {
    return { error: normalizedBatches.error };
  }

  const masterData = await validateActiveMasterTargetByNames(db, category_name, object_name, variant_name);
  if (!masterData.ok) {
    return { error: masterData.message };
  }

  const annualPlanItemIdInput = Object.prototype.hasOwnProperty.call(reqBody, 'annual_plan_item_id')
    ? reqBody.annual_plan_item_id
    : existingPlan?.annual_plan_item_id;
  const annualPlanLink = await validateOptionalAnnualPlanItemLink(db, annualPlanItemIdInput);
  if (!annualPlanLink.ok) {
    return { error: annualPlanLink.message };
  }

  const summary = summarizeBatches(normalizedBatches.batches);
  const status = derivePlanStatus(normalizedBatches.batches, existingPlan?.status, requestedStatus);

  return {
    payload: {
      plan_name,
      category_name: masterData.target.category_name,
      object_name: masterData.target.object_name,
      variant_name: masterData.target.variant_name,
      target_price: summary.target_price,
      plan_quantity: summary.plan_quantity,
      total_amount: summary.total_amount,
      completed_quantity: summary.completed_quantity,
      remaining_quantity: summary.remaining_quantity,
      progress_percent: summary.progress_percent,
      batch_count: summary.batch_count,
      batches: normalizedBatches.batches,
      batchesJson: JSON.stringify(normalizedBatches.batches),
      note,
      track: reqBody.track || null,
      type: reqBody.type || existingPlan?.type || 'manual',
      market_type_preset: reqBody.market_type_preset || existingPlan?.market_type_preset || 'standard',
      annual_plan_item_id: annualPlanLink.value,
      status
    }
  };
};

const setBatchCompletionForStatus = (batches: PlanBatch[], status: string): PlanBatch[] => {
  if (status === 'completed') {
    return batches.map(batch => ({
      ...batch,
      completed_quantity: batch.plan_quantity,
      remaining_quantity: 0,
      status: 'completed'
    }));
  }

  if (status === 'pending') {
    return batches.map(batch => ({
      ...batch,
      completed_quantity: 0,
      remaining_quantity: batch.plan_quantity,
      status: 'pending'
    }));
  }

  return batches;
};

const registerPlanRoutes = (config: PlanConfig) => {
  router.post(`/${config.endpoint}`, async (req, res) => {
    try {
      const db = await getDb();
      const result = await buildPlanPayload(db, req.body);
      if (result.error || !result.payload) {
        return res.status(400).json({ success: false, message: result.error });
      }

      const now = new Date().toISOString();
      const payload = result.payload;
      const insertResult = await db.run(
        `INSERT INTO ${config.tableName} (plan_name, category_name, object_name, variant_name, target_price, plan_quantity, total_amount, note, track, type, market_type_preset, annual_plan_item_id, status, batches, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payload.plan_name,
          payload.category_name,
          payload.object_name,
          payload.variant_name,
          payload.target_price,
          payload.plan_quantity,
          payload.total_amount,
          payload.note,
          payload.track,
          payload.type,
          payload.market_type_preset,
          payload.annual_plan_item_id,
          payload.status,
          payload.batchesJson,
          now,
          now
        ]
      );

      res.json({ success: true, data: { id: insertResult.lastID } });
    } catch (error) {
      console.error(`Error creating ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `新增${config.label}失败` });
    }
  });

  router.put(`/${config.endpoint}/:id`, async (req, res) => {
    try {
      const db = await getDb();
      const { id } = req.params;
      const existingPlan = await db.get(`SELECT * FROM ${config.tableName} WHERE id = ?`, [id]);
      if (!existingPlan) {
        return res.status(404).json({ success: false, message: `${config.label}不存在` });
      }
      if (Number(existingPlan.is_archived) === 1) {
        return res.status(409).json({ success: false, message: `已归档的${config.label}不可编辑，请先恢复` });
      }

      const result = await buildPlanPayload(db, req.body, existingPlan);
      if (result.error || !result.payload) {
        return res.status(400).json({ success: false, message: result.error });
      }

      const payload = result.payload;
      const now = new Date().toISOString();
      const updateResult = await db.run(
        `UPDATE ${config.tableName} SET plan_name = ?, category_name = ?, object_name = ?, variant_name = ?, target_price = ?, plan_quantity = ?, total_amount = ?, note = ?, track = ?, type = ?, market_type_preset = ?, annual_plan_item_id = ?, status = ?, batches = ?, updated_at = ? WHERE id = ?`,
        [
          payload.plan_name,
          payload.category_name,
          payload.object_name,
          payload.variant_name,
          payload.target_price,
          payload.plan_quantity,
          payload.total_amount,
          payload.note,
          payload.track,
          payload.type,
          payload.market_type_preset,
          payload.annual_plan_item_id,
          payload.status,
          payload.batchesJson,
          now,
          id
        ]
      );

      res.json({ success: true, data: { changes: updateResult.changes } });
    } catch (error) {
      console.error(`Error updating ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `编辑${config.label}失败` });
    }
  });

  router.delete(`/${config.endpoint}/:id`, async (req, res) => {
    try {
      const db = await getDb();
      const { id } = req.params;
      const existingPlan = await db.get(`SELECT * FROM ${config.tableName} WHERE id = ?`, [id]);
      if (!existingPlan) {
        return res.status(404).json({ success: false, message: `${config.label}不存在` });
      }

      const result = await db.run(`DELETE FROM ${config.tableName} WHERE id = ?`, [id]);
      res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
      console.error(`Error deleting ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `删除${config.label}失败` });
    }
  });

  const handleArchiveChange = (archived: boolean) => async (req: any, res: any) => {
    const actionLabel = archived ? '归档' : '恢复';
    try {
      const db = await getDb();
      const result = await setPlanArchived(db, {
        tableName: config.tableName,
        label: config.label,
        id: req.params.id,
        archived
      });

      if (!result.ok) {
        return res.status(result.status).json({ success: false, message: result.message });
      }

      res.json({
        success: true,
        data: {
          id: parseInt(String(req.params.id), 10),
          is_archived: result.archived,
          changes: result.changes,
          message: result.message
        }
      });
    } catch (error) {
      console.error(`Error ${actionLabel} ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `${actionLabel}${config.label}失败` });
    }
  };

  // 归档后默认不再出现在列表里，数据保留；只有已完成的计划允许归档。
  router.patch(`/${config.endpoint}/:id/archive`, handleArchiveChange(true));
  router.patch(`/${config.endpoint}/:id/restore`, handleArchiveChange(false));

  router.get(`/${config.endpoint}`, async (req, res) => {
    try {
      const db = await getDb();
      const { status } = req.query;
      const includeArchived = parseIncludeArchivedPlans(req.query.include_archived);
      const includeArchivedPlans = parseIncludeArchivedPlans(req.query.include_archived_plans);
      const params: any[] = [];
      let query = `
        SELECT p.*, ${annualPlanLinkSelectFields}
        FROM ${config.tableName} p
        ${annualPlanLinkJoins('p')}
        WHERE 1 = 1
      `;

      if (status) {
        query += ' AND p.status = ?';
        params.push(status);
      }
      if (!includeArchivedPlans) {
        query += ` AND ${planArchivedFilter('p')}`;
      }
      if (!includeArchived) {
        query += ` AND ${ACTIVE_PLAN_MASTER_FILTER}`;
      }

      query += ' ORDER BY p.created_at DESC, p.id DESC';
      const plans = await db.all(query, params);
      const serialized = plans.map((plan: any) => serializePlan(plan, config.kind));
      const latestPriceMap = await getLatestPriceMap(db);
      const withContext = await attachPlanMarketContexts(db, config.kind, serialized, latestPriceMap);
      res.json({ success: true, data: withContext });
    } catch (error) {
      console.error(`Error fetching ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `获取${config.label}列表失败` });
    }
  });

  router.get(`/${config.endpoint}/price-alerts`, async (_req, res) => {
    try {
      const db = await getDb();
      const plans = await db.all(`
        SELECT p.*, ${annualPlanLinkSelectFields}
        FROM ${config.tableName} p
        ${annualPlanLinkJoins('p')}
        WHERE p.status IN ('pending', 'in_progress')
          AND ${planArchivedFilter('p')}
          AND ${ACTIVE_PLAN_MASTER_FILTER}
        ORDER BY p.updated_at DESC, p.id DESC
      `);
      const serialized = plans.map((plan: any) => serializePlan(plan, config.kind));
      const latestPriceMap = await getLatestPriceMap(db);
      const withContext = await attachPlanMarketContexts(db, config.kind, serialized, latestPriceMap);
      const items = withContext.filter((plan: any) => isAlertTriggerState(plan.market_context?.trigger_state));
      res.json({
        success: true,
        data: {
          items,
          total: items.length,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error(`Error getting ${config.endpoint} price alerts:`, error);
      res.status(500).json({ success: false, message: `获取${config.label}价格到位提醒失败` });
    }
  });

  router.get(`/${config.endpoint}/:id`, async (req, res) => {
    try {
      const db = await getDb();
      const { id } = req.params;
      const plan = await db.get(
        `SELECT p.*, ${annualPlanLinkSelectFields}
         FROM ${config.tableName} p
         ${annualPlanLinkJoins('p')}
         WHERE p.id = ?`,
        [id]
      );

      if (!plan) {
        return res.status(404).json({ success: false, message: `${config.label}不存在` });
      }

      const serialized = serializePlan(plan, config.kind);
      const latestPriceMap = await getLatestPriceMap(db);
      const [withContext] = await attachPlanMarketContexts(db, config.kind, [serialized], latestPriceMap);
      res.json({
        success: true,
        data: {
          ...withContext,
          execution_events: await getPlanExecutionEvents(db, config.kind, id)
        }
      });
    } catch (error) {
      console.error(`Error fetching ${config.endpoint} details:`, error);
      res.status(500).json({ success: false, message: `获取${config.label}详情失败` });
    }
  });

  router.put(`/${config.endpoint}/:id/status`, async (req, res) => {
    try {
      const db = await getDb();
      const { id } = req.params;
      const { status, reason_code, reason_text, note } = req.body;

      if (!validStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: '无效的状态值' });
      }

      const currentPlan = await db.get(`SELECT * FROM ${config.tableName} WHERE id = ?`, [id]);
      if (!currentPlan) {
        return res.status(404).json({ success: false, message: `${config.label}不存在` });
      }
      if (Number(currentPlan.is_archived) === 1) {
        return res.status(409).json({ success: false, message: `已归档的${config.label}不可改状态，请先恢复` });
      }

      const currentStatus = currentPlan.status || 'pending';
      const currentBatches = parseStoredBatches(currentPlan);
      const nextBatches = setBatchCompletionForStatus(currentBatches, status);
      const summary = summarizeBatches(nextBatches);
      const updatedAt = new Date().toISOString();

      await db.run(
        `UPDATE ${config.tableName} SET status = ?, target_price = ?, plan_quantity = ?, total_amount = ?, batches = ?, updated_at = ? WHERE id = ?`,
        [
          status,
          summary.target_price,
          summary.plan_quantity,
          summary.total_amount,
          JSON.stringify(nextBatches),
          updatedAt,
          id
        ]
      );

      const executionEvent = await insertPlanExecutionEvent(
        db,
        config.kind,
        id,
        currentStatus,
        status,
        { reason_code, reason_text, note },
        updatedAt
      );

      res.json({
        success: true,
        data: {
          id: parseInt(id, 10),
          status,
          completed_quantity: summary.completed_quantity,
          remaining_quantity: summary.remaining_quantity,
          progress_percent: summary.progress_percent,
          execution_event: executionEvent,
          updated_at: updatedAt
        }
      });
    } catch (error) {
      console.error(`Error updating ${config.endpoint} status:`, error);
      res.status(500).json({ success: false, message: `更新${config.label}状态失败` });
    }
  });

  router.post(`/${config.endpoint}/:id/copy`, async (req, res) => {
    try {
      const db = await getDb();
      const { id } = req.params;
      const originalPlan = await db.get(`SELECT * FROM ${config.tableName} WHERE id = ?`, [id]);
      if (!originalPlan) {
        return res.status(404).json({ success: false, message: `${config.label}不存在` });
      }

      const originalBatches = parseStoredBatches(originalPlan).map(batch => ({
        ...batch,
        completed_quantity: 0,
        remaining_quantity: batch.plan_quantity,
        status: 'pending'
      }));
      const copyBody = {
        ...originalPlan,
        ...req.body,
        plan_name: req.body.plan_name || `${originalPlan.plan_name} (复制)`,
        batches: req.body.batches || originalBatches,
        status: 'pending'
      };
      const result = await buildPlanPayload(db, copyBody, { ...originalPlan, status: 'pending' });
      if (result.error || !result.payload) {
        return res.status(400).json({ success: false, message: result.error });
      }

      const payload = result.payload;
      const now = new Date().toISOString();
      const insertResult = await db.run(
        `INSERT INTO ${config.tableName} (plan_name, category_name, object_name, variant_name, target_price, plan_quantity, total_amount, note, track, type, market_type_preset, annual_plan_item_id, status, batches, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payload.plan_name,
          payload.category_name,
          payload.object_name,
          payload.variant_name,
          payload.target_price,
          payload.plan_quantity,
          payload.total_amount,
          payload.note,
          payload.track,
          payload.type,
          payload.market_type_preset,
          payload.annual_plan_item_id,
          'pending',
          payload.batchesJson,
          now,
          now
        ]
      );

      res.json({ success: true, data: { id: insertResult.lastID } });
    } catch (error) {
      console.error(`Error copying ${config.endpoint}:`, error);
      res.status(500).json({ success: false, message: `复制${config.label}失败` });
    }
  });
};

planConfigs.forEach(registerPlanRoutes);

router.get('/plans/stats', async (req, res) => {
  try {
    const db = await getDb();

    const buyStats = await db.get(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as amount
       FROM buying_plans p
       WHERE p.status IN (?, ?)
         AND ${planArchivedFilter('p')}
         AND ${ACTIVE_PLAN_MASTER_FILTER}`,
      ['pending', 'in_progress']
    );

    const sellStats = await db.get(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as amount
       FROM selling_plans p
       WHERE p.status IN (?, ?)
         AND ${planArchivedFilter('p')}
         AND ${ACTIVE_PLAN_MASTER_FILTER}`,
      ['pending', 'in_progress']
    );

    const buyStatsByCategory = await db.all(
      `SELECT p.category_name, COUNT(*) as count, COALESCE(SUM(p.total_amount), 0) as amount
       FROM buying_plans p
       WHERE p.status IN (?, ?)
         AND ${planArchivedFilter('p')}
         AND ${ACTIVE_PLAN_MASTER_FILTER}
       GROUP BY p.category_name`,
      ['pending', 'in_progress']
    );

    const sellStatsByCategory = await db.all(
      `SELECT p.category_name, COUNT(*) as count, COALESCE(SUM(p.total_amount), 0) as amount
       FROM selling_plans p
       WHERE p.status IN (?, ?)
         AND ${planArchivedFilter('p')}
         AND ${ACTIVE_PLAN_MASTER_FILTER}
       GROUP BY p.category_name`,
      ['pending', 'in_progress']
    );

    res.json({
      success: true,
      data: {
        total_count: buyStats.count + sellStats.count,
        total_amount: buyStats.amount + sellStats.amount,
        buy_count: buyStats.count,
        buy_amount: buyStats.amount,
        sell_count: sellStats.count,
        sell_amount: sellStats.amount,
        buy_stats_by_category: buyStatsByCategory,
        sell_stats_by_category: sellStatsByCategory
      }
    });
  } catch (error) {
    console.error('Error getting plan stats:', error);
    res.status(500).json({ success: false, message: '获取计划统计数据失败' });
  }
});

router.post('/buying-plans/:id/execute-to-position', async (req, res) => {
  try {
    const actualPrice = Number(req.body?.actual_price);
    const actualQuantity = Number(req.body?.actual_quantity);
    const batchDate = String(req.body?.batch_date || '').trim();
    if (!Number.isFinite(actualPrice) || actualPrice <= 0) {
      return res.status(400).json({ success: false, message: '实际成交价必须大于 0' });
    }
    if (!Number.isFinite(actualQuantity) || actualQuantity <= 0) {
      return res.status(400).json({ success: false, message: '实际成交数量必须大于 0' });
    }
    if (!isValidDateOnly(batchDate)) {
      return res.status(400).json({ success: false, message: '买入日期格式错误' });
    }
    const buyFee = req.body?.buy_fee;
    if (buyFee !== undefined && buyFee !== null && buyFee !== '') {
      const feeNumber = Number(buyFee);
      if (!Number.isFinite(feeNumber) || feeNumber < 0) {
        return res.status(400).json({ success: false, message: '买入手续费必须大于等于 0' });
      }
    }
    const unlockAt = req.body?.unlock_at;
    if (unlockAt !== undefined && unlockAt !== null && String(unlockAt).trim() !== '') {
      const parsedUnlock = validateOptionalDateOnlyOrLocalDateTime(unlockAt, '解锁可售时间');
      if (!parsedUnlock.ok) {
        return res.status(400).json({ success: false, message: parsedUnlock.message });
      }
      req.body.unlock_at = parsedUnlock.value;
    }

    const db = await getDb();
    await db.run('BEGIN IMMEDIATE TRANSACTION');
    try {
      const data = await executeBuyingPlanToPosition(db, req.params.id, req.body || {});
      await db.run('COMMIT');
      res.json({ success: true, message: '已入仓并更新计划进度', data });
    } catch (error) {
      await db.run('ROLLBACK').catch(() => undefined);
      throw error;
    }
  } catch (error) {
    const status = Number((error as { status?: number }).status || 500);
    const message = error instanceof Error ? error.message : String(error);
    if (status >= 400 && status < 500) {
      return res.status(status).json({ success: false, message });
    }
    console.error('Error executing buying plan to position:', error);
    res.status(500).json({ success: false, message: '录入成交并入仓失败' });
  }
});

router.get('/plans/price-alerts', async (_req, res) => {
  try {
    const db = await getDb();
    const items = await getBuyingPlanPriceAlerts(db);

    res.json({
      success: true,
      data: {
        items,
        total: items.length,
        generated_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting plan price alerts:', error);
    res.status(500).json({ success: false, message: '获取计划价格到位提醒失败' });
  }
});

export default router;
