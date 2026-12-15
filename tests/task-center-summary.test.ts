import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTaskRunPayload } from "../src/services/workspaceTaskCenterService";

test("backup writes override an empty primary source result", () => {
  const summary = summarizeTaskRunPayload({
    primary: {
      records: [],
      inserted_count: 0,
      updated_count: 0,
      source_count: 0
    },
    backup: {
      records: Array.from({ length: 50 }, (_, index) => ({ price: 1000 + index })),
      inserted_count: 50,
      updated_count: 0,
      source_count: 50
    },
    backup_used: true
  });

  assert.equal(summary.inserted, 50);
  assert.equal(summary.data_status, "updated");
});

test("a genuinely empty successful run remains no source data", () => {
  const summary = summarizeTaskRunPayload({
    records: [],
    inserted_count: 0,
    updated_count: 0,
    source_count: 0
  });

  assert.equal(summary.inserted, 0);
  assert.equal(summary.updated, 0);
  assert.equal(summary.data_status, "no_source_data");
});

test("pipeline step writes are included in the top-level task result", () => {
  const summary = summarizeTaskRunPayload({
    steps: [
      {
        key: "primary_source",
        data: { records: [], source_count: 0 }
      },
      {
        key: "backup_source",
        data: { inserted_count: 3, source_count: 3 }
      }
    ]
  });

  assert.equal(summary.inserted, 3);
  assert.equal(summary.data_status, "updated");
});

test("qiandao goclient daily contract fields map to updated", () => {
  const summary = summarizeTaskRunPayload({
    success: true,
    spu_count: 54,
    imported: 54,
    bid_filled: 50,
    curve_inserted: 12,
    price_inserted: 8,
    source_count: 54,
    matched_count: 54,
    inserted: 20,
    updated: 50,
    skipped: 4
  });

  assert.equal(summary.source_count, 54);
  assert.equal(summary.matched_count, 54);
  assert.equal(summary.inserted, 20);
  assert.equal(summary.updated, 50);
  assert.equal(summary.skipped, 4);
  assert.equal(summary.data_status, "updated");
});

test("legacy qiandao payload without contract fields still counts writes", () => {
  const summary = summarizeTaskRunPayload({
    success: true,
    message: "千岛求购日更完成",
    spu_count: 44,
    imported: 40,
    bid_filled: 38,
    curve_inserted: 10,
    price_inserted: 6
  });

  assert.equal(summary.source_count, 44);
  assert.equal(summary.matched_count, 40);
  assert.equal(summary.inserted, 16);
  assert.equal(summary.updated, 38);
  assert.equal(summary.skipped, 2);
  assert.equal(summary.data_status, "updated");
});

test("qiandao empty successful run remains no source data warning-ready", () => {
  const summary = summarizeTaskRunPayload({
    success: true,
    spu_count: 0,
    imported: 0,
    bid_filled: 0,
    curve_inserted: 0,
    price_inserted: 0,
    source_count: 0,
    matched_count: 0,
    inserted: 0,
    updated: 0,
    skipped: 0
  });

  assert.equal(summary.data_status, "no_source_data");
  assert.equal(summary.inserted, 0);
  assert.equal(summary.updated, 0);
});

test("qiandao skipped-directory unmapped list does not inflate mapping_gap_count", () => {
  const summary = summarizeTaskRunPayload({
    success: true,
    inserted: 1,
    unmapped: ["851816824398995685"],
    unmapped_enabled_objects: []
  });

  assert.equal(summary.mapping_gap_count, 0);
  assert.equal(summary.inserted, 1);
});

test("explicit unmapped_count still counts as mapping gap", () => {
  const summary = summarizeTaskRunPayload({
    success: true,
    inserted: 1,
    unmapped: ["851816824398995685"],
    unmapped_count: 2
  });

  assert.equal(summary.mapping_gap_count, 2);
});

test("successful run with only skips is no_change, not updated", () => {
  const summary = summarizeTaskRunPayload({
    inserted_count: 0,
    updated_count: 0,
    skipped_count: 5,
    source_count: 10,
    matched_count: 5,
    filtered_count: 230
  });

  assert.equal(summary.data_status, "no_change");
  assert.equal(summary.skipped, 5);
});

