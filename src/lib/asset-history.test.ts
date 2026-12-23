import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addedWalletsNote,
  assetMonths,
  changeSince,
  dayLabel,
  formatPercent,
  monthsBefore,
  sliceRange,
  type AssetHistory,
} from "./asset-history";
import { addDays, daysBetween } from "./cycle";

/** Totals that change on the given days and stay the same in between */
function history(today: string, steps: [string, number][], extra: Partial<AssetHistory> = {}): AssetHistory {
  const start = steps[0][0];
  const all = Array.from({ length: daysBetween(start, today) + 1 }, (_, i) => {
    const date = addDays(start, i);
    return steps.findLast(([from]) => from <= date)![1];
  });
  return { today, start, all, free: all, recordDates: [], addedWallets: [], ...extra };
}

// The totals of the design
const design = history(
  "2026-12-23",
  [
    ["2026-06-23", 21_232_146],
    ["2026-06-28", 21_042_345],
    ["2026-08-09", 19_990_115],
    ["2026-09-28", 21_895_239],
    ["2026-10-28", 23_450_945],
    ["2026-12-10", 25_315_748],
  ],
  { recordDates: ["2026-06-28", "2026-08-09", "2026-09-28", "2026-10-28", "2026-12-10"] },
);

test("months run from payday to payday and match the design", () => {
  const months = assetMonths(design, 28);
  assert.deepEqual(
    months.slice(0, 5).map((m) => [m.label, m.range, m.change, m.total, m.empty]),
    [
      ["Des", "28 Nov – hari ini", 1_864_803, 25_315_748, false],
      ["Nov", "28 Okt – 27 Nov", 1_555_706, 23_450_945, false],
      ["Okt", "28 Sep – 27 Okt", 1_905_124, 21_895_239, false],
      ["Sep", "28 Agu – 27 Sep", 0, 19_990_115, true],
      ["Agu", "28 Jul – 27 Agu", -1_052_230, 19_990_115, false],
    ],
  );
  // The first one starts at the first record, and all of them add up to the whole change
  assert.equal(months.at(-1)!.range, "23 Jun – 27 Jun");
  assert.equal(months.reduce((sum, m) => sum + m.change, 0), 25_315_748 - 21_232_146);
});

test("a month is only empty without records and without a change", () => {
  const steps: [string, number][] = [["2026-10-01", 100], ["2026-11-10", 90]];
  const gold = assetMonths(history("2026-12-15", steps), 1);
  assert.deepEqual(gold.map((m) => [m.label, m.change, m.empty]), [["Des", 0, true], ["Nov", -10, false], ["Okt", 0, true]]);
  const recorded = assetMonths(history("2026-12-15", steps, { recordDates: ["2026-12-01"] }), 1);
  assert.equal(recorded[0].empty, false);
});

test("payday today starts a new month; other years are named", () => {
  const months = assetMonths(history("2026-01-28", [["2025-11-30", 5]]), 28);
  assert.deepEqual(months.map((m) => [m.label, m.range]), [
    ["Feb", "28 Jan – hari ini"],
    ["Jan", "28 Des – 27 Jan"],
    ["Des 2025", "30 Nov – 27 Des"],
  ]);
});

test("periods start on the same day months ago, or at the first record", () => {
  assert.equal(monthsBefore("2026-12-23", 6), "2026-06-23");
  assert.equal(monthsBefore("2026-05-31", 3), "2026-02-28");
  assert.equal(monthsBefore("2026-01-15", 3), "2025-10-15");
  const month = sliceRange(design, design.all, 1);
  assert.equal(month.start, "2026-11-23");
  assert.equal(month.values.length, 31);
  assert.equal(month.values[0], 23_450_945);
  assert.equal(sliceRange(design, design.all, 6).values.length, design.all.length);
  assert.equal(sliceRange(history("2026-12-23", [["2026-12-01", 1]]), [1], 6).start, "2026-12-01");
});

test("change and percentage as in the design, no percentage from zero or below", () => {
  const up = changeSince(21_232_146, 25_315_748);
  assert.equal(up.amount, 4_083_602);
  assert.equal(formatPercent(up.percent!), "19,2%");
  const down = changeSince(21_232_146, 19_990_115);
  assert.equal(down.amount, -1_242_031);
  assert.equal(formatPercent(down.percent!), "5,8%");
  assert.equal(changeSince(-294_700, 100).percent, null);
  assert.equal(changeSince(0, 100).percent, null);
});

test("labels", () => {
  assert.equal(dayLabel("2026-12-23", "2026-12-23"), "Hari ini");
  assert.equal(dayLabel("2026-09-12", "2026-12-23"), "12 Sep");
  assert.equal(dayLabel("2025-09-12", "2026-12-23"), "12 Sep 2025");
  const note = addedWalletsNote({
    ...design,
    addedWallets: [
      { name: "Bibit Nikah", createdOn: "2026-12-14" },
      { name: "Tring", createdOn: "2026-12-16" },
    ],
  });
  assert.equal(
    note,
    "Bibit Nikah dan Tring baru dicatat Desember. Saldonya dihitung sejak itu, jadi kenaikan bulan itu tidak semuanya uang baru.",
  );
  assert.equal(addedWalletsNote(design), null);
});
