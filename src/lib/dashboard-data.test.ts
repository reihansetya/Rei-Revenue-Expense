import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDashboardData, type DashboardRpc } from "./dashboard-data";

const category = (id: string, name: string, budget: number | null = null) => ({
  id, name, type: "expense", icon: "x", color: "#000000", budget,
});

const raw: DashboardRpc = {
  payday: 28,
  daily: [
    { date: "2026-11-27", type: "expense", category_id: "food", amount: "999" }, // previous cycle
    { date: "2026-11-28", type: "income", category_id: null, amount: "10000" },
    { date: "2026-11-28", type: "expense", category_id: "food", amount: "100.50" },
    { date: "2026-12-22", type: "expense", category_id: "food", amount: 200 },
    { date: "2026-12-22", type: "expense", category_id: "invest", amount: 3000 },
    { date: "2026-12-27", type: "expense", category_id: null, amount: 50 },
  ],
  categories: [category("food", "Makan", 500), category("invest", "Investasi")],
  recent: [],
};

test("running cycle: totals, categories, budget, days and trend agree", () => {
  const d = buildDashboardData(raw, "2026-12-22", "2026-12-22");
  assert.equal(d.cycle.start, "2026-11-28");
  assert.equal(d.cycle.dayIndex, 25);
  assert.equal(d.cycle.daysLeft, 6);
  assert.deepEqual(
    [d.cycleIncome, d.cycleExpense, d.cycleInvestment, d.cycleNet],
    [10000, 350.5, 3000, 6649.5],
  );
  assert.deepEqual(d.spendingByCategory.map((c) => [c.id, c.name, c.total]), [
    ["food", "Makan", 300.5],
    [null, "Lainnya", 50],
  ]);
  assert.deepEqual(d.budgetProgress.map((b) => [b.id, b.total]), [["food", 300.5]]);
  assert.equal(d.dailyData.length, 30);
  assert.equal(d.dailyData.find((x) => x.isToday)?.expense, 200);
  assert.deepEqual(d.cycleTrend.map((t) => t.hasData), [false, false, false, false, true, true]);
  assert.equal(d.cycleTrend[5].net, d.cycleNet);
});

test("a past cycle keeps the trend on the running one", () => {
  const d = buildDashboardData(raw, "2026-10-28", "2026-12-22");
  assert.equal(d.cycle.isCurrent, false);
  assert.equal(d.cycleExpense, 999);
  assert.equal(d.cycleTrend[5].start, "2026-11-28");
  assert.deepEqual(d.cycleTrend.map((t) => t.selected), [false, false, false, false, true, false]);
});

test("a new user without a payday or transactions", () => {
  const d = buildDashboardData(
    { payday: null, daily: [], categories: [], recent: [] }, "2026-12-22", "2026-12-22",
  );
  assert.equal(d.cycle.start, "2026-11-28");
  assert.equal(d.cycleNet, 0);
  assert.deepEqual(d.spendingByCategory, []);
});
