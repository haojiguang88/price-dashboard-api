import assert from "node:assert/strict";
import test from "node:test";
import {
  buildQualityAlertRecheckMetadata,
  detectSeriesQualityAlerts,
  popmartTradeDayKey,
  recordedPriceSupportedByPopmartTrades,
  type QualityAlertRecord
} from "../src/services/priceQualityAlertService";

const rec = (
  id: number,
  date: string,
  price: number,
  category = "华为",
  extra: Partial<QualityAlertRecord> = {}
): QualityAlertRecord => ({
  id,
  date,
  category,
  object_name: extra.object_name || "测试机",
  variant: extra.variant || "黑色",
  price,
  note: extra.note ?? null
});

test("plain quality alert recheck does not invent a correction record", () => {
  const metadata = buildQualityAlertRecheckMetadata({
    resolved: false,
    snapshotMessage: "价格变化异常",
    activeMessage: "当前疑点仍存在"
  });

  assert.equal(metadata.action, "recheck_unresolved");
  assert.equal(metadata.correctionRecordId, null);
  assert.match(metadata.note, /^重新检测后疑点仍存在/);
});

test("quality alert recheck links only an actual correction record", () => {
  const metadata = buildQualityAlertRecheckMetadata({
    resolved: true,
    correctionRecordId: 42,
    snapshotMessage: "价格变化异常"
  });

  assert.equal(metadata.action, "auto_fixed_after_correction");
  assert.equal(metadata.correctionRecordId, 42);
  assert.equal(metadata.note, "保存价格后自动巡检，原疑点已消失");
});

test("later manual rechecks preserve an existing correction relationship", () => {
  const metadata = buildQualityAlertRecheckMetadata({
    resolved: false,
    existingCorrectionRecordId: 42,
    snapshotMessage: "价格变化异常"
  });

  assert.equal(metadata.action, "recheck_unresolved");
  assert.equal(metadata.correctionRecordId, 42);
});

test("same-day quotes are allowed when they only reflect market movement", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-14", 3515),
    rec(2, "2026-11-14", 3515),
    rec(3, "2026-11-15", 3525),
    rec(4, "2026-11-15", 3600)
  ]);
  assert.equal(detections.length, 0);
});

test("same-day quotes are not quality alerts even when the spread is huge", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-14", 3515),
    rec(2, "2026-11-14", 351)
  ]);
  assert.equal(detections.length, 0);
});

test("electronics daily swings below 30 percent stay out of the quality pool", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-07", 6820),
    rec(2, "2026-11-08", 6140)
  ]);
  assert.equal(detections.length, 0);
});

test("a 30 percent jump stays out of the quality pool", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-07", 100, "泡泡玛特"),
    rec(2, "2026-11-08", 150, "泡泡玛特")
  ]);
  assert.equal(detections.length, 0);
});

test("an overnight 100 percent jump is flagged once when trades cannot back it", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-07", 366, "泡泡玛特", { object_name: "小野系列", variant: "暂泊" }),
    rec(2, "2026-11-08", 825, "泡泡玛特", { object_name: "小野系列", variant: "暂泊" })
  ]);
  assert.deepEqual(detections.map((item) => [item.alertType, item.record.id]), [
    ["LARGE_MOVE_FROM_PREVIOUS", 2]
  ]);
});

test("popmart 100 percent jumps are skipped when real trades cover the recorded price", () => {
  const bounds = new Map([
    [popmartTradeDayKey("Zsiga", "忙碌的脑袋", "2026-11-09"), { min: 105, max: 228, count: 123 }]
  ]);
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-08", 112, "泡泡玛特", { object_name: "Zsiga", variant: "忙碌的脑袋" }),
    rec(2, "2026-11-09", 228, "泡泡玛特", { object_name: "Zsiga", variant: "忙碌的脑袋" })
  ], { popmartTradeBounds: bounds });
  assert.equal(detections.length, 0);
});

test("popmart 100 percent jumps stay if the recorded price is outside real trades", () => {
  const bounds = new Map([
    [popmartTradeDayKey("大娃", "mega400%梵高博物馆杏花", "2026-02-08"), { min: 2364, max: 2364, count: 1 }]
  ]);
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-02-07", 2450, "泡泡玛特", { object_name: "大娃", variant: "mega400%梵高博物馆杏花" }),
    rec(2, "2026-02-08", 5182, "泡泡玛特", { object_name: "大娃", variant: "mega400%梵高博物馆杏花" })
  ], { popmartTradeBounds: bounds });
  assert.equal(detections.length, 1);
  assert.equal(detections[0].record.id, 2);
});

test("isolated spikes below 100 percent overnight are not a separate alert type", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-11-07", 100, "纪念币"),
    rec(2, "2026-11-08", 150, "纪念币"),
    rec(3, "2026-11-09", 105, "纪念币")
  ]);
  assert.equal(detections.length, 0);
});

test("recorded popmart prices are supported only inside the real trade range", () => {
  assert.equal(recordedPriceSupportedByPopmartTrades(228, { min: 105, max: 228, count: 123 }), true);
  assert.equal(recordedPriceSupportedByPopmartTrades(5182, { min: 2364, max: 2364, count: 1 }), false);
  assert.equal(recordedPriceSupportedByPopmartTrades(825, null), false);
});

test("hand-entered 工商卡 series is left out of the quality pool", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-01-02", 530, "纪念币", { object_name: "工商卡", variant: "2025年", note: "当时银价低" }),
    rec(2, "2026-02-20", 1999, "纪念币", { object_name: "工商卡", variant: "2025年", note: "普通裸币" })
  ]);
  assert.equal(detections.length, 0);
});

test("outdated electronics quotes are not treated as a same-day data error", () => {
  const detections = detectSeriesQualityAlerts([
    rec(1, "2026-03-26", 1810, "荣耀", { object_name: "Power 12+256G", note: "来源标记为非当天更新" }),
    rec(2, "2026-10-19", 2590, "荣耀", { object_name: "Power 12+256G", note: "来源标记为非当天更新" })
  ]);
  assert.equal(detections.length, 0);
});
