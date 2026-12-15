import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateSwingMetrics,
  DEFAULT_ELASTICITY_SIDEWAYS_MODE,
  DEFAULT_ELASTICITY_SIDEWAYS_THRESHOLD_PERCENT,
  isActiveOnlyQuery
} from "../src/routes/elasticityAnalysisRoutes";

test("active_only query accepts 1/true and ignores other values", () => {
  assert.equal(isActiveOnlyQuery("1"), true);
  assert.equal(isActiveOnlyQuery("true"), true);
  assert.equal(isActiveOnlyQuery("TRUE"), true);
  assert.equal(isActiveOnlyQuery("0"), false);
  assert.equal(isActiveOnlyQuery(undefined), false);
});

test("泡泡玛特反弹先扣 3% 卖出费用，盖不住费用不算一轮", () => {
  const blocked = calculateSwingMetrics([100, 90, 92], "泡泡玛特");
  assert.equal(blocked.sell_fee_rate, 0.03);
  assert.equal(blocked.completed_swing_count, 0);
  assert.equal(blocked.tradable_space_passed, false);
  assert.match(blocked.tradable_space_hint, /3%/);
});

test("泡泡玛特毛波动刚过 8% 时，扣费后不再达到可做门槛", () => {
  const tight = calculateSwingMetrics([719, 661, 719], "泡泡玛特");
  assert.equal(tight.completed_swing_count, 1);
  assert.ok(tight.net_range_amount > 30);
  assert.ok(tight.net_range_rate < 8);
  assert.equal(tight.tradable_space_passed, false);
  assert.equal(tight.elasticity_pattern, "有往返但空间不足");
});

test("泡泡玛特扣费后仍过 30 元和 8% 才算可做", () => {
  const tradable = calculateSwingMetrics([2067, 1208, 1692], "泡泡玛特");
  assert.equal(tradable.completed_swing_count, 1);
  assert.ok(tradable.net_range_amount >= 30);
  assert.ok(tradable.net_range_rate >= 8);
  assert.equal(tradable.tradable_space_passed, true);
  const rebound = 1692 * 0.97 - 1208;
  assert.ok(Math.abs(tradable.effective_swing_amount - Math.min(2067 - 1208, rebound)) < 0.01);
});

test("CS2饰品反弹先扣 2% 卖出与提现费用，盖不住费用不算一轮", () => {
  const blocked = calculateSwingMetrics([100, 90, 91.5], "CS2饰品");
  assert.equal(blocked.sell_fee_rate, 0.02);
  assert.equal(blocked.completed_swing_count, 0);
  assert.equal(blocked.tradable_space_passed, false);
  assert.match(blocked.tradable_space_hint, /2%/);
});

test("CS2饰品扣费后仍过 5 元和 6% 才算可做", () => {
  const tradable = calculateSwingMetrics([100, 80, 100], "CS2饰品");
  assert.equal(tradable.sell_fee_rate, 0.02);
  assert.equal(tradable.completed_swing_count, 1);
  assert.ok(tradable.net_range_amount >= 5);
  assert.ok(tradable.net_range_rate >= 6);
  assert.equal(tradable.tradable_space_passed, true);
  const rebound = 100 * 0.98 - 80;
  assert.ok(Math.abs(tradable.effective_swing_amount - Math.min(100 - 80, rebound)) < 0.01);
});

test("弹性分析默认按百分比 2% 横盘判定", () => {
  assert.equal(DEFAULT_ELASTICITY_SIDEWAYS_MODE, "percent");
  assert.equal(DEFAULT_ELASTICITY_SIDEWAYS_THRESHOLD_PERCENT, 2);
});

test("没有卖出费用的品类仍按毛价差判断", () => {
  const gross = calculateSwingMetrics([200, 100, 180], "游戏机");
  assert.equal(gross.sell_fee_rate, 0);
  assert.equal(gross.completed_swing_count, 1);
  assert.equal(gross.tradable_space_passed, true);
  assert.ok(Math.abs(gross.net_range_amount - 100) < 0.01);
});
