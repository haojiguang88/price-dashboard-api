import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { YOUPIN_CS2_CATALOG, YOUPIN_CS2_CATEGORY_NAME } from "../src/constants/youpinCs2Catalog";
import {
  applyCs2PitAssessment,
  assessCs2Pit,
  CS2_PIT_MODEL_VERSION,
  CS2_PIT_WINDOW_DAYS,
  loadCs2PitAssessments,
  subtractIsoDays,
  type Cs2PitBook,
  type Cs2PitPricePoint
} from "../src/services/cs2PitService";

const AS_OF = "2027-01-01";
const LIVE_DB = path.join(process.cwd(), "data/price_dashboard_business_dev.db");

const dailyPoints = (
  count: number,
  priceAt: (index: number, date: string) => number,
  endDate = AS_OF
): Cs2PitPricePoint[] => {
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(end - (count - 1 - index) * 86400000).toISOString().slice(0, 10);
    return { date, price: priceAt(index, date) };
  });
};

const healthyBook = (overrides: Partial<Cs2PitBook> = {}): Cs2PitBook => ({
  date: AS_OF,
  flash_min_price: 102,
  bid_price: 100,
  ask_qty: 500,
  bid_qty: 40,
  ...overrides
});

const thinBook = (): Cs2PitBook => healthyBook({
  flash_min_price: 112,
  bid_price: 100,
  ask_qty: 26
});

const waitSeries = () => dailyPoints(260, (index) => 100 + (index % 7) * 0.2);

test("样本不足或停更超过 7 天时不下结论", () => {
  const short = assessCs2Pit({
    points: dailyPoints(80, () => 10),
    book: healthyBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(short.state, "insufficient");
  assert.equal(short.strategy_tag, "样本待积累");
  assert.equal(short.position_level, "中位");
  assert.match(short.strategy_hint, /有效样本不足 250 日/);
  assert.match(short.strategy_hint, /^【稀有\/绝版】/);

  const stalePoints = dailyPoints(260, () => 10, subtractIsoDays(AS_OF, 12));
  const stale = assessCs2Pit({
    points: stalePoints,
    book: healthyBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(stale.state, "insufficient");
  assert.equal(stale.days_since_latest, 12);
  assert.match(stale.pit_hint, /最新价格已停更 12 天/);
});

test("年线或 MA20 过热时标记高位兑现", () => {
  const ma250Spike = dailyPoints(260, (index) => (index < 250 ? 100 : 140));
  const overheatYear = assessCs2Pit({
    points: ma250Spike,
    book: healthyBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(overheatYear.state, "overheat");
  assert.equal(overheatYear.strategy_tag, "高弹性高位兑现");
  assert.equal(overheatYear.position_level, "高位");
  assert.ok((overheatYear.dist_ma250_pct || 0) > 25);
  assert.match(overheatYear.pit_hint, /严禁追高/);

  const ma20Spike = dailyPoints(260, (index) => (index < 250 ? 100 : 100 + (index - 249) * 3));
  const overheatMa20 = assessCs2Pit({
    points: ma20Spike,
    book: thinBook(),
    supplyStatus: "active_drop",
    supplyLabel: "活跃掉落",
    asOfDate: AS_OF
  });
  assert.equal(overheatMa20.state, "overheat");
  assert.ok((overheatMa20.dist_ma20_pct || 0) > 15);
  assert.equal(overheatMa20.thin_book, true);
  assert.match(overheatMa20.pit_hint, /盘口提示：买卖价差约/);
});

test("极深黄金坑按供给和盘口分流", () => {
  const pitPoints = dailyPoints(260, (index) => (index < 200 ? 100 : 100 - (index - 199) * 0.7));
  const rareHealthy = assessCs2Pit({
    points: pitPoints,
    book: healthyBook({ flash_min_price: 60, bid_price: 59 }),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(rareHealthy.state, "deep_pit");
  assert.equal(rareHealthy.strategy_tag, "高弹性低位候选");
  assert.equal(rareHealthy.position_level, "低位");
  assert.ok(rareHealthy.pos_365d < 20);
  assert.ok((rareHealthy.dist_ma250_pct || 0) <= -25);
  assert.match(rareHealthy.pit_hint, /极深黄金坑观察/);

  const rareThin = assessCs2Pit({
    points: pitPoints,
    book: thinBook(),
    supplyStatus: "capsule_discontinued",
    supplyLabel: "停售胶囊",
    asOfDate: AS_OF
  });
  assert.equal(rareThin.state, "deep_pit");
  assert.equal(rareThin.strategy_tag, "中弹性低位观察");
  assert.match(rareThin.pit_hint, /盘口偏浅/);
  assert.equal(rareThin.pit_hint.includes("盘口提示："), false);

  const activeDrop = assessCs2Pit({
    points: pitPoints,
    book: healthyBook({ flash_min_price: 60, bid_price: 59 }),
    supplyStatus: "active_drop",
    supplyLabel: "活跃掉落",
    asOfDate: AS_OF
  });
  assert.equal(activeDrop.state, "deep_pit");
  assert.equal(activeDrop.strategy_tag, "中弹性低位观察");
  assert.match(activeDrop.pit_hint, /持续产出\/增发/);
});

test("年线上方温和右侧与年线下方弱反弹分开", () => {
  const rightPoints = dailyPoints(260, (index) => 100 + index * 0.04);
  const rareRight = assessCs2Pit({
    points: rightPoints,
    book: healthyBook({ flash_min_price: 111, bid_price: 110 }),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(rareRight.state, "trend_right");
  assert.equal(rareRight.strategy_tag, "中弹性低位观察");
  assert.equal(rareRight.position_level, "中位");
  assert.match(rareRight.pit_hint, /年线上方温和右侧区/);

  const thinRight = assessCs2Pit({
    points: rightPoints,
    book: thinBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(thinRight.state, "trend_right");
  assert.equal(thinRight.strategy_tag, "中弹性继续观察");

  const wait = assessCs2Pit({
    points: waitSeries(),
    book: healthyBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assert.equal(wait.state, "below_ma250_wait");
  assert.equal(wait.strategy_tag, "高弹性中位等待");
  assert.match(wait.pit_hint, /年线下方半山腰\/弱反弹区/);
});

test("applyCs2PitAssessment 覆盖位置窗口并保留供给结构", () => {
  const assessment = assessCs2Pit({
    points: waitSeries(),
    book: healthyBook(),
    supplyStatus: "rare_discontinued",
    supplyLabel: "稀有/绝版",
    asOfDate: AS_OF
  });
  assessment.supply = {
    status: "rare_discontinued",
    label: "稀有/绝版",
    source_case: "凤凰稀有箱",
    is_override: false,
    confirmed_at: null,
    note: "",
    pit_hint: assessment.pit_hint
  };
  const item: any = {
    strategy_tag: "旧标签",
    strategy_hint: "旧提示",
    position_rate: 12,
    cs2_supply: { label: "稀有/绝版", pit_hint: "旧等坑" }
  };
  applyCs2PitAssessment(item, assessment);
  assert.equal(item.strategy_tag, "高弹性中位等待");
  assert.equal(item.position_rate, assessment.pos_365d);
  assert.equal(item.position_window_days, CS2_PIT_WINDOW_DAYS);
  assert.equal(item.score_model_version, CS2_PIT_MODEL_VERSION);
  assert.equal(item.is_bottom_testing, false);
  assert.equal(item.recent_spike_pullback, false);
  assert.equal(item.cs2_supply.pit_hint, assessment.pit_hint);
  assert.equal(item.cs2_pit.state, "below_ma250_wait");
  assert.equal(item.action_hint, item.strategy_hint);
});

test("loadCs2PitAssessments 读取近 400 天日线且同日保留最后一条", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "cs2-pit-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({ filename, allowCreate: true, initialize: initializeBusinessBaseSchema });
  try {
    const db = await manager.getDb();
    await db.exec(`
      CREATE TABLE IF NOT EXISTS market_book_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        object_name TEXT NOT NULL,
        variant TEXT NOT NULL DEFAULT '',
        date TEXT NOT NULL,
        source_key TEXT NOT NULL,
        flash_min_price REAL,
        flash_selling_qty INTEGER,
        ask_qty INTEGER,
        bid_qty INTEGER,
        bid_price REAL,
        captured_at TEXT NOT NULL
      )
    `);
    const points = waitSeries();
    for (const point of points) {
      await db.run(
        "INSERT INTO price_records (date, category, object_name, variant, price) VALUES (?, ?, ?, ?, ?)",
        [point.date, YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场", point.price]
      );
    }
    await db.run(
      "INSERT INTO price_records (date, category, object_name, variant, price) VALUES (?, ?, ?, ?, ?)",
      [AS_OF, YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场", 88]
    );
    await db.run(
      `INSERT INTO market_book_snapshots
        (category, object_name, variant, date, source_key, flash_min_price, flash_selling_qty, ask_qty, bid_qty, bid_price, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [YOUPIN_CS2_CATEGORY_NAME, "AK-47 红线", "久经沙场", AS_OF, "youpin_cs2", 90, 800, 800, 20, 88, `${AS_OF}T12:00:00`]
    );

    const assessments = await loadCs2PitAssessments(db, AS_OF);
    const assessment = assessments.get("AK-47 红线|久经沙场");
    assert.ok(assessment);
    assert.equal(assessment?.latest_price, 88);
    assert.equal(assessment?.sample_days, points.length);
    assert.equal(assessment?.supply?.status, "rare_discontinued");
    assert.match(assessment?.strategy_hint || "", /^【稀有\/绝版】/);
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("本地库 2027-01-01 的 20 个 CS2 标品没有黄金坑误报", async (t) => {
  if (!existsSync(LIVE_DB)) {
    t.skip("本地业务库不存在");
    return;
  }
  const manager = new DatabaseManager({ filename: LIVE_DB, allowCreate: false });
  try {
    const db = await manager.getDb();
    const assessments = await loadCs2PitAssessments(db, AS_OF);
    const overheat = new Set(["M4A4 二西莫夫|久经沙场", "梦魇武器箱|原箱", "Fever 武器箱|原箱", "Gallery 武器箱|原箱"]);
    for (const item of YOUPIN_CS2_CATALOG) {
      const key = `${item.objectName}|${item.variantName}`;
      const assessment = assessments.get(key);
      assert.ok(assessment, `${key} 缺少评估`);
      assert.notEqual(assessment?.strategy_tag, "高弹性低位候选", `${key} 误报黄金坑`);
      assert.notEqual(assessment?.state, "deep_pit", `${key} 误报 deep_pit`);
      if (overheat.has(key)) {
        assert.equal(assessment?.state, "overheat", `${key} 应标过热`);
        assert.equal(assessment?.strategy_tag, "高弹性高位兑现");
      } else if (key === "AK-47 红线|久经沙场") {
        assert.equal(assessment?.state, "insufficient");
        assert.equal(assessment?.strategy_tag, "样本待积累");
        assert.ok((assessment?.days_since_latest || 0) > 7);
      } else {
        assert.equal(assessment?.state, "below_ma250_wait", `${key} 应为年线下方等待`);
        assert.equal(assessment?.strategy_tag, "高弹性中位等待");
      }
    }
    const huntsman = assessments.get("猎杀者匕首|原版");
    assert.equal(huntsman?.thin_book, true);
    assert.match(huntsman?.strategy_hint || "", /盘口提示：买卖价差约/);
    assert.equal(YOUPIN_CS2_CATALOG.length, 20);
  } finally {
    await manager.close();
  }
});
