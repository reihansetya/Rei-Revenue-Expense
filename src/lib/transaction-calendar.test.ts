import assert from "node:assert/strict";
import { test } from "node:test";
import { flowKind, isRealDate } from "./cycle";
import { buildDashboardData, type DashboardRpc } from "./dashboard-data";
import { buildCalendar, dayLevels, resolveCalendar, type CalendarRow } from "./transaction-calendar";

const row = (date: string, amount: number | string, category: string | null = "Makan", type = "expense"): CalendarRow => ({
  date, amount, type, categories: category ? { name: category } : null,
});

// Totals per day in the design (design/kalender-transaksi), 28 Nov – 24 Des
const EXPENSE = [
  4381933, 371000, 46400, 156382, 18728, 127844, 10000, 389693, 247918, 209000, 475626, 0, 50000, 10000,
  330840, 340900, 126300, 55000, 188200, 152500, 93440, 48600, 0, 27000, 289630, 85533, 280315,
];
const INCOME = [
  9676000, 0, 47000, 0, 0, 38, 0, 21000, 119000, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 9000, 0, 20150, 0, 150000, 2260, 0, 5000,
];

test("levels follow the rank, as in the design", () => {
  assert.deepEqual(dayLevels(EXPENSE), [
    4, 4, 1, 3, 1, 2, 1, 4, 3, 3, 4, 0, 2, 1,
    4, 4, 2, 2, 3, 3, 2, 1, 0, 1, 4, 2, 3,
  ]);
  assert.deepEqual(dayLevels(INCOME), [
    4, 0, 3, 0, 0, 1, 0, 3, 4, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 2, 0, 2, 0, 4, 1, 0, 2,
  ]);
});

test("levels: few days and equal amounts", () => {
  assert.deepEqual(dayLevels([]), []);
  assert.deepEqual(dayLevels([0, 0]), [0, 0]);
  assert.deepEqual(dayLevels([0, 500]), [0, 4]);
  assert.deepEqual(dayLevels([1, 2, 3, 4]), [1, 2, 3, 4]);
  // Equal amounts always look the same
  assert.deepEqual(dayLevels([5, 5, 5, 5]), [1, 1, 1, 1]);
  assert.deepEqual(dayLevels([1, 7, 7, 9]), [1, 2, 2, 4]);
});

test("what counts where: Investasi apart, Balancing included, transfers nowhere", () => {
  assert.equal(flowKind("expense", " investasi "), "investment");
  assert.equal(flowKind("expense", "Balancing"), "expense");
  assert.equal(flowKind("income", "Balancing"), "income");
  assert.equal(flowKind("income", "Investasi"), "income");
  assert.equal(flowKind("expense", null), "expense");
  assert.equal(flowKind("transfer", null), null);
});

const rows = [
  row("2026-11-28", "4300000", "Tagihan"),
  row("2026-11-28", 81933, "Balancing"),
  row("2026-11-28", 2342000, "Investasi"),
  row("2026-11-28", 9676000, "Gaji", "income"),
  row("2026-12-09", 700, "Investasi"),
  row("2026-12-24", "280315.50", null),
  row("2026-12-25", 1000),
  row("2026-12-27", 5000), // dated ahead
  row("2026-12-24", 99, null, "transfer"),
];

test("calendar of the running cycle", () => {
  const c = buildCalendar(rows, "2026-11-28", "2026-12-25", "expense");
  assert.equal(c.days.length, 30);
  assert.deepEqual(c.totals, { expense: 4668248.5, income: 9676000, investment: 2342700 });
  assert.deepEqual(c.days[0], { date: "2026-11-28", status: "past", amount: 4381933, level: 4 });
  assert.equal(c.days[27].status, "today");
  // Ahead: in the total, but no amount or color on the day
  assert.deepEqual(c.days[29], { date: "2026-12-27", status: "future", amount: 0, level: 0 });
  assert.equal(c.filledDays, 3);
  assert.equal(c.emptyDays, 25); // 27 past days, two of them filled; today is not counted

  const invest = buildCalendar(rows, "2026-11-28", "2026-12-25", "investment");
  assert.deepEqual(invest.days.filter((d) => d.level > 0).map((d) => [d.date, d.amount]), [
    ["2026-11-28", 2342000],
    ["2026-12-09", 700],
  ]);
});

test("days before the first recorded transaction are not empty days", () => {
  // 28 Feb – 27 Mar, recording started on 14 Mar
  assert.equal(buildCalendar([], "2026-02-28", "2026-12-25", "expense").emptyDays, 14);
});

test("the same amounts per day and totals as Beranda", () => {
  const names = ["Tagihan", "Balancing", "Investasi", "Gaji", "Makan"];
  const raw: DashboardRpc = {
    payday: 28,
    daily: rows.map((r) => ({ date: r.date, type: r.type, category_id: r.categories?.name ?? null, amount: r.amount })),
    categories: names.map((name) => ({ id: name, name, type: "expense", icon: "x", color: "#000000", budget: null })),
    recent: [],
  };
  const beranda = buildDashboardData(raw, "2026-12-25", "2026-12-25");
  const calendar = buildCalendar(rows, beranda.cycle.start, "2026-12-25", "expense");
  // Beranda shows nothing on days ahead either
  const shown = beranda.dailyData.map((d) => (d.isComplete || d.isToday ? d.expense : 0));
  assert.deepEqual(calendar.days.map((d) => d.amount), shown);
  assert.deepEqual(calendar.days.map((d) => d.date), beranda.dailyData.map((d) => d.date));
  assert.deepEqual(calendar.totals, {
    expense: beranda.cycleExpense, income: beranda.cycleIncome, investment: beranda.cycleInvestment,
  });
});

test("cycle and selected day from the URL", () => {
  const today = "2026-12-25";
  const pick = (params: { date?: string; cycle?: string }, payday = 28) => {
    const c = resolveCalendar(params, today, payday);
    return [c.start, c.end, c.selected];
  };
  const running = ["2026-11-28", "2026-12-27", today];
  assert.deepEqual(pick({}), running);
  assert.deepEqual(pick({ date: "2026-12-09" }), ["2026-11-28", "2026-12-27", "2026-12-09"]);
  assert.deepEqual(pick({ date: "2026-11-27" }), ["2026-10-28", "2026-11-27", "2026-11-27"]);
  assert.deepEqual(pick({ cycle: "2026-10-28" }), ["2026-10-28", "2026-11-27", null]);
  assert.deepEqual(pick({ cycle: "2026-12-01" }), running);
  // A date wins over a cycle
  assert.deepEqual(pick({ date: "2026-12-09", cycle: "2026-10-28" })[0], "2026-11-28");
  // Ahead, before the first cycle, not a date
  for (const date of ["2026-12-26", "2026-02-27", "2026-02-31", "2026-13-45", "x", ""]) {
    assert.deepEqual(pick({ date }), running, date);
  }
  // Payday on the 1st: calendar months
  assert.deepEqual(pick({ date: "2026-11-30" }, 1), ["2026-11-01", "2026-11-30", "2026-11-30"]);

  const first = resolveCalendar({ cycle: "2026-02-28" }, today, 28);
  assert.deepEqual([first.canPrev, first.canNext, first.isCurrent], [false, true, false]);
  const last = resolveCalendar({}, today, 28);
  assert.deepEqual([last.canPrev, last.canNext, last.isCurrent], [true, false, true]);
});

test("real dates", () => {
  assert.equal(isRealDate("2028-02-29"), true);
  assert.equal(isRealDate("2026-02-29"), false);
  assert.equal(isRealDate("2026-99-99"), false);
  assert.equal(isRealDate(undefined), false);
});
