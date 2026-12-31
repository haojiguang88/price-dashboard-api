import {
  CS2_SUPPLY_LABELS,
  YOUPIN_CS2_CATALOG,
  YOUPIN_CS2_CATEGORY_NAME,
  YOUPIN_CS2_RETIRED_CATALOG,
  type Cs2SupplyStatus,
  type YoupinCs2CatalogItem
} from '../constants/youpinCs2Catalog';

export const CS2_SUPPLY_STATUSES = [
  'rare_discontinued',
  'active_case_skin',
  'armory_exchange',
  'active_drop',
  'capsule_discontinued'
] as const;

export type Cs2SupplyInfo = {
  status: Cs2SupplyStatus;
  label: string;
  source_case: string;
  is_override: boolean;
  confirmed_at: string | null;
  note: string;
  pit_hint: string;
};

export type Cs2ResolvedSupply = {
  status: Cs2SupplyStatus;
  source_case: string;
  is_override: boolean;
  confirmed_at: string | null;
  note: string;
  position_rate?: number;
};

const ALL_CS2_CATALOG: YoupinCs2CatalogItem[] = [
  ...YOUPIN_CS2_CATALOG,
  ...YOUPIN_CS2_RETIRED_CATALOG
];

const supplyKey = (objectName: string, variantName: string) => `${objectName}|${variantName}`;

const parseExtra = (value: unknown): Record<string, any> => {
  try {
    const parsed = JSON.parse(String(value || '{}'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

export const isCs2SupplyStatus = (value: unknown): value is Cs2SupplyStatus => (
  (CS2_SUPPLY_STATUSES as readonly string[]).includes(String(value))
);

export const findCs2CatalogItem = (objectName: string, variantName: string) => (
  ALL_CS2_CATALOG.find((item) => item.objectName === objectName && item.variantName === variantName) || null
);

export const buildCs2PitHint = (status: Cs2SupplyStatus, positionRate: number) => {
  const rate = Number(positionRate);
  const high = Number.isFinite(rate) && rate >= 70;
  const low = Number.isFinite(rate) && rate < 35;

  if (status === 'rare_discontinued' || status === 'capsule_discontinued') {
    if (high) return '无官方补货压力，但当前在高位，不追高、等明显回撤再看';
    if (low) return '无官方补货压力且已到低位，结合盘口求/售比等企稳，注意买入锁 7 天';
    return '无官方补货压力，当前中位继续耐心等黄金坑';
  }

  if (status === 'armory_exchange' || status === 'active_drop') {
    if (high) return '仍在武库/活跃池持续产出，警惕传闻脉冲，不追高';
    if (low) return '虽处低位但仍持续增发，注意 7 天冷却，别重仓硬接';
    return '持续产出中，非绝版，只防脉冲、等深回撤或轮换确认';
  }

  return '所属箱子仍在活跃掉落、存量慢增；结合位置与盘口等回撤企稳，注意买入锁 7 天';
};

export const buildCs2SupplyInfo = (
  item: Pick<YoupinCs2CatalogItem, 'supplyStatus' | 'sourceCase'> | { supplyStatus: Cs2SupplyStatus; sourceCase: string },
  resolved: Cs2ResolvedSupply
): Cs2SupplyInfo => {
  const status = isCs2SupplyStatus(resolved.status) ? resolved.status : item.supplyStatus;
  const sourceCase = resolved.source_case || item.sourceCase;
  return {
    status,
    label: CS2_SUPPLY_LABELS[status],
    source_case: sourceCase,
    is_override: Boolean(resolved.is_override),
    confirmed_at: resolved.confirmed_at || null,
    note: resolved.note || '',
    pit_hint: buildCs2PitHint(status, Number(resolved.position_rate ?? 50))
  };
};

export const loadCs2SupplyMap = async (db: any) => {
  const result = new Map<string, Cs2ResolvedSupply>();
  ALL_CS2_CATALOG.forEach((item) => {
    result.set(supplyKey(item.objectName, item.variantName), {
      status: item.supplyStatus,
      source_case: item.sourceCase,
      is_override: false,
      confirmed_at: null,
      note: ''
    });
  });

  const profileRows = await db.all(
    `SELECT COALESCE(object_name, '') AS object_name, COALESCE(variant_name, '') AS variant_name, extra_json
       FROM category_profiles
      WHERE category_name = ? AND COALESCE(is_deleted, 0) = 0 AND status = 'active'`,
    [YOUPIN_CS2_CATEGORY_NAME]
  );

  profileRows.forEach((row: any) => {
    const extra = parseExtra(row.extra_json);
    const state = extra.cs2_supply_state;
    if (!state || !isCs2SupplyStatus(state.status)) return;
    const objectName = String(row.object_name || '');
    const variantName = String(row.variant_name || '');
    if (!objectName) return;
    const key = supplyKey(objectName, variantName);
    const existing = result.get(key);
    const catalogItem = findCs2CatalogItem(objectName, variantName);
    result.set(key, {
      status: state.status,
      source_case: existing?.source_case || catalogItem?.sourceCase || String(state.source_case || ''),
      is_override: true,
      confirmed_at: String(state.confirmed_at || '').slice(0, 10) || null,
      note: String(state.note || '')
    });
  });

  return result;
};

export const resolveCs2Supply = (
  supplyMap: Map<string, Cs2ResolvedSupply>,
  objectName: string,
  variantName: string
) => (
  supplyMap.get(supplyKey(objectName, variantName))
  || supplyMap.get(supplyKey(objectName, ''))
  || null
);

/** 只改画像 extra_json 里的 cs2_supply_state，不动画像正文。status 为空时恢复目录默认。 */
export const saveCs2SupplyState = async (
  db: any,
  input: {
    object_name: string;
    variant_name: string;
    status: Cs2SupplyStatus | null;
    note?: string;
    confirmed_at: string;
  }
) => {
  const category = await db.get('SELECT id FROM categories WHERE name = ?', [YOUPIN_CS2_CATEGORY_NAME]);
  const existing = await db.get(
    `SELECT id, extra_json FROM category_profiles
      WHERE category_name = ? AND COALESCE(object_name, '') = ? AND COALESCE(variant_name, '') = ?
        AND COALESCE(is_deleted, 0) = 0
      ORDER BY id LIMIT 1`,
    [YOUPIN_CS2_CATEGORY_NAME, input.object_name, input.variant_name]
  );
  const extra = parseExtra(existing?.extra_json);
  if (input.status) {
    const note = input.note
      ?? (extra.cs2_supply_state?.status === input.status ? String(extra.cs2_supply_state?.note || '') : '');
    extra.cs2_supply_state = {
      status: input.status,
      confirmed_at: input.confirmed_at,
      note
    };
  } else {
    delete extra.cs2_supply_state;
  }
  const now = new Date().toISOString();
  if (existing) {
    await db.run('UPDATE category_profiles SET extra_json = ?, updated_at = ? WHERE id = ?', [
      JSON.stringify(extra), now, existing.id
    ]);
    return Number(existing.id);
  }
  if (!input.status) return null;
  const inserted = await db.run(
    `INSERT INTO category_profiles
      (category_id, category_name, object_name, variant_name, extra_json, status, note, is_deleted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, 0, ?, ?)`,
    [
      category?.id ?? null, YOUPIN_CS2_CATEGORY_NAME, input.object_name, input.variant_name,
      JSON.stringify(extra), '由波动性分析的 CS2 供给标注创建', now, now
    ]
  );
  return Number(inserted.lastID);
};

export const buildCs2SupplyInfoForTarget = (
  objectName: string,
  variantName: string,
  resolved: Cs2ResolvedSupply | null,
  positionRate: number
): Cs2SupplyInfo | null => {
  const catalogItem = findCs2CatalogItem(objectName, variantName);
  if (!resolved && !catalogItem) return null;
  const fallback = catalogItem || {
    supplyStatus: resolved!.status,
    sourceCase: resolved!.source_case
  };
  const nextResolved: Cs2ResolvedSupply = resolved || {
    status: catalogItem!.supplyStatus,
    source_case: catalogItem!.sourceCase,
    is_override: false,
    confirmed_at: null,
    note: ''
  };
  return buildCs2SupplyInfo(fallback, { ...nextResolved, position_rate: positionRate });
};
