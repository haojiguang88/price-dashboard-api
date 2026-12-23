import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseManager, initializeBusinessBaseSchema } from "../src/config/database";
import { runMigrations } from "../src/migrations";
import {
  assessPopmartSwing,
  dropBeforeKindSplice,
  findBestWave,
  loadPopmartAssessments,
  savePopmartSupplyState,
  type PopmartBook,
  type PopmartPricePoint,
  type PopmartSupplyState
} from "../src/services/popmartSwingService";

const AS_OF = "2026-12-20"; // 周日，保证每周都是完整 7 天

/** 每个数字是一周的价格，最后一周截止到 AS_OF。 */
const weekly = (prices: number[], kind: string | null = "flash_min"): PopmartPricePoint[] => {
  const end = Date.parse(`${AS_OF}T00:00:00.000Z`);
  return prices.flatMap((price, week) => Array.from({ length: 7 }, (_, day) => ({
    date: new Date(end - ((prices.length - 1 - week) * 7 + (6 - day)) * 86400000).toISOString().slice(0, 10),
    price,
    price_kind: kind
  })));
};

const supply = (status: PopmartSupplyState["status"], confirmed_at = "2026-12-20"): PopmartSupplyState => ({
  status, confirmed_at, note: "", scope: "variant"
});
const book: PopmartBook = {
  date: AS_OF, flash_min_price: 1130, flash_selling_qty: 108, bid_price: 1121, bid_qty: 12
};
// 有浪、回落后横住
const LOW_AFTER_WAVE = [1010, 1010, 1100, 1300, 1600, 1740, 1650, 1500, 1200, 1250, 1150, 1140, 1135, 1130];
const assess = (prices: number[], state: PopmartSupplyState | null, nextBook: PopmartBook | null = book) => (
  assessPopmartSwing({ points: weekly(prices), book: nextBook, supply: state, asOfDate: AS_OF })
);

test("有需求、补得少、低位企稳、有人接，才是低位候选", () => {
  assert.equal(assess(LOW_AFTER_WAVE, supply("scarce_in_demand")).strategy_tag, "高弹性低位候选");
});

test("随时能买的，再便宜也不进", () => {
  assert.equal(assess(LOW_AFTER_WAVE, supply("always_available")).strategy_tag, "随时能买不进");
});

test("MOKOKO 和福袋单独看", () => {
  assert.equal(assess(LOW_AFTER_WAVE, supply("separate_play")).strategy_tag, "单独玩法");
});

test("没标、暂时没货、标注过期都不能直接进候选", () => {
  assert.equal(assess(LOW_AFTER_WAVE, null).strategy_tag, "低位待确认补货");
  assert.equal(assess(LOW_AFTER_WAVE, supply("sold_out")).strategy_tag, "低位待确认补货");
  assert.equal(assess(LOW_AFTER_WAVE, supply("scarce_in_demand", "2026-11-01")).strategy_tag, "低位待确认补货");
});

test("求购太薄或没有求购，不进候选", () => {
  assert.equal(assess(LOW_AFTER_WAVE, supply("scarce_in_demand"), null).strategy_tag, "低位接不住");
  assert.equal(
    assess(LOW_AFTER_WAVE, supply("scarce_in_demand"), { ...book, bid_qty: 3 }).strategy_tag,
    "低位接不住"
  );
});

test("只有下跌没有反弹，最高价减最低价再大也不算浪", () => {
  const result = assess([600, 580, 550, 520, 480, 450, 420, 400, 380, 350, 330, 310, 300, 295], supply("scarce_in_demand"));
  assert.equal(result.wave_passed, false);
  assert.equal(result.strategy_tag, "单边阴跌排后");
});

test("还在连跌的不算企稳", () => {
  const prices = [3200, 3200, 3400, 3500, 3600, 3700, 3700, 3700, 4200, 4230, 3900, 3700, 3500, 3400];
  assert.equal(assess(prices, supply("scarce_in_demand")).strategy_tag, "有浪等企稳");
});

test("单日尖刺不算浪", () => {
  const points = weekly(Array(14).fill(300));
  points[40].price = 600;
  const result = assessPopmartSwing({ points, book, supply: supply("scarce_in_demand"), asOfDate: AS_OF });
  assert.equal(result.wave_passed, false);
});

test("波段必须先低后高，并扣 3% 卖出费用", () => {
  assert.ok((findBestWave([{ date: "a", price: 200 }, { date: "b", price: 100 }])?.rate ?? 0) < 0);
  assert.ok(Math.abs((findBestWave([{ date: "a", price: 100 }, { date: "b", price: 200 }])?.rate ?? 0) - 94) < 0.01);
});

test("成交均价和闪购价断层过大时，只用换口径之后的数据", () => {
  const points = [...weekly(Array(14).fill(125), "avg_deal")];
  points.slice(-5).forEach(point => { point.price = 230; point.price_kind = "flash_min"; });
  assert.equal(dropBeforeKindSplice(points).length, 5);
  const result = assessPopmartSwing({ points, book, supply: null, asOfDate: AS_OF });
  assert.equal(result.strategy_tag, "样本待积累");
});

test("真实急跌那天恰好是手工价或夹了一条成交价，不能当成换口径", () => {
  const points = weekly(LOW_AFTER_WAVE);
  const drop = points.findIndex(point => point.price === 1200);
  points[drop].price_kind = "manual";
  points[drop + 2].price_kind = "avg_deal";
  points[drop + 2].price = 990;
  const result = assessPopmartSwing({ points, book, supply: supply("scarce_in_demand"), asOfDate: AS_OF });
  assert.equal(result.week_count, 14);
  assert.equal(result.strategy_tag, "高弹性低位候选");
});

test("首发炒高的价格不算浪，也不当位置参照", () => {
  const points = weekly([330, 340, 380, 395, 340, 230, ...Array(12).fill(180), 172, 178]);
  const input = { points, book, supply: supply("scarce_in_demand"), asOfDate: AS_OF };
  assert.equal(assessPopmartSwing(input).wave_passed, true);
  const based = assessPopmartSwing({ ...input, priceBaseFrom: points[42].date });
  assert.equal(based.wave_passed, false);
  assert.equal(based.strategy_tag, "低优先级");
});

test("迁移写入供给标注，重新标注不动画像正文", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "popmart-swing-"));
  const filename = path.join(directory, "business.db");
  const manager = new DatabaseManager({ filename, allowCreate: true, initialize: initializeBusinessBaseSchema });
  try {
    await manager.getDb();
    await runMigrations(filename);
    const db = await manager.getDb();
    const read = async (objectName: string, variantName: string) => {
      const row = await db.get(
        `SELECT supply_mode, extra_json FROM category_profiles
          WHERE category_name = '泡泡玛特' AND COALESCE(object_name, '') = ? AND COALESCE(variant_name, '') = ? AND is_deleted = 0`,
        [objectName, variantName]
      );
      return { mode: row?.supply_mode, state: JSON.parse(row?.extra_json || "{}").supply_state };
    };
    assert.equal((await read("Zsiga", "向往之处")).state.status, "scarce_in_demand");
    assert.equal((await read("MOKOKO系列", "")).state.status, "separate_play");
    const before = await read("哭娃", "咕噜咕噜");
    assert.equal(before.state.status, "always_available");
    await savePopmartSupplyState(db, {
      object_name: "哭娃", variant_name: "咕噜咕噜", status: "sold_out", note: "停补", confirmed_at: "2027-01-05"
    });
    const after = await read("哭娃", "咕噜咕噜");
    assert.equal(after.state.status, "sold_out");
    assert.equal(after.mode, before.mode);
    // 当天只有求购、还没采到闪购时，用前一天完整的盘口
    for (const point of weekly(LOW_AFTER_WAVE)) {
      await db.run(
        "INSERT INTO price_records (date, category, object_name, variant, price, price_kind) VALUES (?, '泡泡玛特', 'Zsiga', '姜饼人', ?, 'flash_min')",
        [point.date, point.price]
      );
    }
    for (const [date, flash, bid] of [["2026-12-19", 1130, 1121], ["2026-12-20", null, 1125]]) {
      await db.run(
        `INSERT INTO market_book_snapshots (category, object_name, variant, date, source_key, flash_min_price, bid_price, bid_qty, captured_at)
         VALUES ('泡泡玛特', 'Zsiga', '姜饼人', ?, 'qiandao_popmart', ?, ?, 12, ?)`,
        [date, flash, bid, `${date}T19:00:00+08:00`]
      );
    }
    const assessed = (await loadPopmartAssessments(db, AS_OF)).get("Zsiga|姜饼人");
    assert.equal(assessed?.bid_price, 1121);
    // 原样再确认：只更新日期，备注保留
    await savePopmartSupplyState(db, {
      object_name: "哭娃", variant_name: "咕噜咕噜", status: "sold_out", confirmed_at: "2027-02-05"
    });
    assert.deepEqual((await read("哭娃", "咕噜咕噜")).state, { status: "sold_out", confirmed_at: "2027-02-05", note: "停补" });
  } finally {
    await manager.close();
    await rm(directory, { recursive: true, force: true });
  }
});
