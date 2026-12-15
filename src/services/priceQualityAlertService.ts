export const QUALITY_LARGE_MOVE_PERCENT = 100;
export const QUALITY_MEDIAN_OUTLIER_RATIO = 0.5;
export const POPMART_CATEGORY = "泡泡玛特";
export const QIADAO_POPMART_SOURCE_KEY = "qiandao_popmart";
export const QIADAO_CURVE_TRADE_PREFIX = "qiandao:curve365|";

export type QualityAlertType = "LARGE_MOVE_FROM_PREVIOUS";

export interface QualityAlertRecord {
  id: number;
  date: string;
  category: string;
  object_name: string;
  variant: string;
  price: number;
  note?: string | null;
}

const OUTDATED_SOURCE_NOTE = "来源标记为非当天更新";

const isHandEnteredGongshangCard = (record: QualityAlertRecord) => (
  record.category === "纪念币" && record.object_name === "工商卡"
);

const hasOutdatedSourceNote = (record?: QualityAlertRecord | null) => (
  Boolean(record?.note && String(record.note).includes(OUTDATED_SOURCE_NOTE))
);

export interface QualityAlertDetection<T extends QualityAlertRecord = QualityAlertRecord> {
  record: T;
  alertType: QualityAlertType;
  severity: "critical" | "warning";
  message: string;
  basis: Record<string, unknown>;
}

export interface PopmartTradeDayBound {
  min: number;
  max: number;
  count: number;
}

export type PopmartTradeDayBoundMap = Map<string, PopmartTradeDayBound>;

export const popmartTradeDayKey = (objectName: string, variant: string, date: string) => (
  `${objectName}\t${variant}\t${String(date).slice(0, 10)}`
);

export const recordedPriceSupportedByPopmartTrades = (
  price: number,
  bound?: PopmartTradeDayBound | null
) => {
  if (!bound || bound.count < 1 || !Number.isFinite(price)) return false;
  return price + 1e-6 >= bound.min && price - 1e-6 <= bound.max;
};

export const loadPopmartTradeDayBounds = async (db: any): Promise<PopmartTradeDayBoundMap> => {
  const rows = await db.all(
    `SELECT
        object_name,
        COALESCE(variant, '') AS variant,
        trade_date AS date,
        MIN(price) AS min_price,
        MAX(price) AS max_price,
        COUNT(*) AS trade_count
     FROM market_trades
     WHERE source_key = ?
       AND category = ?
       AND price IS NOT NULL
       AND price > 0
       AND (external_id IS NULL OR external_id NOT LIKE ?)
     GROUP BY object_name, COALESCE(variant, ''), trade_date`,
    [QIADAO_POPMART_SOURCE_KEY, POPMART_CATEGORY, `${QIADAO_CURVE_TRADE_PREFIX}%`]
  );

  const bounds: PopmartTradeDayBoundMap = new Map();
  rows.forEach((row: any) => {
    const min = Number(row.min_price);
    const max = Number(row.max_price);
    const count = Number(row.trade_count);
    if (!Number.isFinite(min) || !Number.isFinite(max) || count < 1) return;
    bounds.set(
      popmartTradeDayKey(String(row.object_name || ""), String(row.variant || ""), String(row.date || "")),
      { min, max, count }
    );
  });
  return bounds;
};

const toDateValue = (date: string) => new Date(`${date}T00:00:00`).getTime();

const roundNumber = (value: number, digits = 2) => Number(value.toFixed(digits));

const percentChange = (current: number, previous: number) => {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
};

const moveSeverity = (changePercent: number): "critical" | "warning" => (
  Math.abs(changePercent) >= 80 ? "critical" : "warning"
);

export const detectSeriesQualityAlerts = <T extends QualityAlertRecord>(
  seriesRecords: T[],
  options: { popmartTradeBounds?: PopmartTradeDayBoundMap } = {}
): QualityAlertDetection<T>[] => {
  const records = [...seriesRecords].sort(
    (a, b) => toDateValue(a.date) - toDateValue(b.date) || a.id - b.id
  );
  if (records.some(isHandEnteredGongshangCard)) return [];
  const detections: QualityAlertDetection<T>[] = [];

  for (let index = 1; index < records.length; index += 1) {
    const record = records[index];
    const previous = records[index - 1];
    if (previous.date === record.date || previous.price <= 0) continue;
    if (hasOutdatedSourceNote(record) || hasOutdatedSourceNote(previous)) continue;

    const change = percentChange(record.price, previous.price);
    if (change === null || Math.abs(change) < QUALITY_LARGE_MOVE_PERCENT) continue;

    if (record.category === POPMART_CATEGORY) {
      const bound = options.popmartTradeBounds?.get(
        popmartTradeDayKey(record.object_name, record.variant, record.date)
      );
      if (recordedPriceSupportedByPopmartTrades(record.price, bound)) continue;
    }

    detections.push({
      record,
      alertType: "LARGE_MOVE_FROM_PREVIOUS",
      severity: moveSeverity(change),
      message: `较上一条 ${previous.date} 的 ${roundNumber(previous.price)} 变动 ${roundNumber(change)}%，隔天差超过 100%，需要确认是漏位/录错还是源数据异常`,
      basis: {
        baseline_record_id: previous.id,
        baseline_date: previous.date,
        baseline_price: roundNumber(previous.price),
        change_percent: roundNumber(change),
        threshold_profile: "quality_pool_100"
      }
    });
  }

  return detections;
};

interface QualityAlertRecheckMetadataInput {
  resolved: boolean;
  correctionRecordId?: number | null;
  existingCorrectionRecordId?: number | null;
  activeMessage?: string | null;
  snapshotMessage: string;
}

export interface QualityAlertRecheckMetadata {
  action: string;
  note: string;
  correctionRecordId: number | null;
}

const toPositiveRecordId = (value?: number | null) => (
  Number.isInteger(value) && Number(value) > 0 ? Number(value) : null
);

export const buildQualityAlertRecheckMetadata = ({
  resolved,
  correctionRecordId,
  existingCorrectionRecordId,
  activeMessage,
  snapshotMessage
}: QualityAlertRecheckMetadataInput): QualityAlertRecheckMetadata => {
  const currentCorrectionRecordId = toPositiveRecordId(correctionRecordId);
  const linkedCorrectionRecordId = currentCorrectionRecordId
    ?? toPositiveRecordId(existingCorrectionRecordId);
  const afterCorrection = currentCorrectionRecordId !== null;

  if (resolved) {
    return {
      action: afterCorrection ? 'auto_fixed_after_correction' : 'recheck_resolved',
      note: afterCorrection ? '保存价格后自动巡检，原疑点已消失' : '重新检测，原疑点已消失',
      correctionRecordId: linkedCorrectionRecordId
    };
  }

  return {
    action: afterCorrection ? 'correction_recheck_unresolved' : 'recheck_unresolved',
    note: `${afterCorrection ? '保存价格后自动巡检，' : '重新检测后'}疑点仍存在：${activeMessage || snapshotMessage}`,
    correctionRecordId: linkedCorrectionRecordId
  };
};
