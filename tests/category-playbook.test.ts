import assert from "node:assert/strict";
import test from "node:test";
import { assessDragonNote, assessSilverDragon, buildSpreadConclusion } from "../src/services/categoryPlaybookService";

const AS_OF = "2026-12-20";
const cost = { low: 40, high: 50, confirmed_at: "2026-12-20" };
const weekly = (prices: number[]) => {
  const end = Date.parse(AS_OF);
  return prices.flatMap((price, week) => Array.from({ length: 7 }, (_, day) => ({
    date: new Date(end - ((prices.length - 1 - week) * 7 + (6 - day)) * 86400000).toISOString().slice(0, 10),
    price,
    price_kind: null
  })));
};
const FALLING = [52, 55, 60, 64, 61, 59, 58, 57, 55, 54, 52, 50, 47, 45];
const run = (variantName: string, prices: number[], dealerCost: typeof cost | null = cost) => (
  assessDragonNote({ variantName, points: weekly(prices), dealerCost, asOfDate: AS_OF })
);

test("散张进币商成本区可以分批，还在跌时只进一小批", () => {
  const result = run("散张", FALLING);
  assert.equal(result.tag, "成本区可分批");
  assert.match(result.hint, /只先进一小批/);
});

test("标10 折成单张再比，两款同价同结论", () => {
  const prices = FALLING.map(price => price * 10 + 70);
  assert.equal(run("标10带4", prices).tag, "有浪等企稳");
  assert.equal(run("标10不带4", prices).tag, "有浪等企稳");
});

test("没填币商成本就不出分批结论", () => {
  assert.notEqual(run("散张", FALLING, null).tag, "成本区可分批");
});

test("撸货品类只看差价，不能撸的直接标出来", () => {
  const item = { category_name: "小米", current_price: 3000, current_date: "2026-12-19" };
  assert.equal(buildSpreadConclusion(item, null, AS_OF).tag, "看差价");
  assert.match(buildSpreadConclusion({ ...item, current_date: "2026-11-01" }, null, AS_OF).hint, /已过期/);
  assert.equal(buildSpreadConclusion(item, { reason: "空中激活", since: "2026-09-30" }, AS_OF).tag, "暂时不能撸");
});

const SILVER_DOWN = [14, 14, 13.8, 13.5, 13, 12.5, 12, 11.4, 10.8, 10, 9.6, 9.2, 8.8, 8.4];
const SILVER_FLAT = [12, 11, 10, 9, 8.8, 8.6, 8.6, 8.6, 8.6, 8.6, 8.6, 8.6, 8.6, 8.6];
const silver = (prices: number[], silverPrices: number[], isLeader = true) => assessSilverDragon({
  isLeader, points: weekly(prices), silverPoints: weekly(silverPrices), entryPrice: 700, asOfDate: AS_OF
});
const HOLD = [890, 890, 890, 880, 880, 870, 860, 840, 820, 800, 780, 760, 755];

test("25 龙银没到第一批位就等，到了先进一小批", () => {
  assert.equal(silver([...HOLD, 750], SILVER_DOWN).tag, "高弹性中位等待");
  const near = silver([...HOLD, 710], SILVER_DOWN);
  assert.equal(near.tag, "低位可分批");
  assert.match(near.hint, /先进一小批，银价企稳再加/);
  assert.match(silver([...HOLD, 710], SILVER_FLAT).hint, /银价也稳了/);
});

test("跌破 700 一周内先看能不能收回，超过一周停手", () => {
  assert.equal(silver([...HOLD, 690], SILVER_DOWN).tag, "低位可分批");
  assert.equal(silver([...HOLD.slice(1), 690, 680], SILVER_DOWN).tag, "跌破停手");
});

test("26 龙银只跟银价", () => {
  assert.equal(silver([...HOLD, 700], SILVER_DOWN, false).tag, "等银价企稳");
  assert.equal(silver([...HOLD, 700], SILVER_FLAT, false).tag, "跟银价看");
});
