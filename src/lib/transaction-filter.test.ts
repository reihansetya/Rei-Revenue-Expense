import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_SELECTION,
  applySelection,
  filterChips,
  removeChip,
  toSelection,
  toggleItem,
  type FilterSelection,
} from "./transaction-filter";

const categories = [
  { id: "e-bal", name: "Balancing", type: "expense" as const },
  { id: "e-food", name: "Makan & Minum", type: "expense" as const },
  { id: "i-bal", name: "Balancing", type: "income" as const },
  { id: "i-gaji", name: "Gaji", type: "income" as const },
];
const accounts = [
  { id: "bca", name: "BCA" },
  { id: "cash", name: "Cash" },
];
const base = { search: "kopi", type: "all", categoryIds: [], accountIds: [], period: "last" };
const select = (part: Partial<FilterSelection>) =>
  applySelection(base, { ...EMPTY_SELECTION, ...part });

test("same-named categories of both types stay apart", () => {
  const filters = select({ income: ["i-bal"] });
  assert.deepEqual(filters.categoryIds, ["i-bal"]);
  assert.deepEqual(toSelection(filters, categories), {
    expense: [],
    income: ["i-bal"],
    accounts: [],
  });
});

test("all of one type is the type filter, so uncategorized rows are included", () => {
  const filters = select({ expense: "all" });
  assert.equal(filters.type, "expense");
  assert.deepEqual(filters.categoryIds, []);
  assert.equal(filters.wholeType, undefined);
});

test("all of one type plus some of the other uses wholeType, both ways round", () => {
  const a = select({ expense: "all", income: ["i-bal"] });
  assert.equal(a.type, "all");
  assert.equal(a.wholeType, "expense");
  assert.deepEqual(a.categoryIds, ["i-bal"]);

  const b = select({ expense: ["e-food"], income: "all" });
  assert.equal(b.wholeType, "income");
  assert.deepEqual(b.categoryIds, ["e-food"]);
});

test("everything selected is no filter", () => {
  const filters = select({ expense: "all", income: "all", accounts: "all" });
  assert.equal(filters.type, "all");
  assert.deepEqual(filters.categoryIds, []);
  assert.deepEqual(filters.accountIds, []);
  assert.deepEqual(filterChips(filters, categories, accounts), []);
});

test("selections survive the round trip; search and period are kept", () => {
  const selections: FilterSelection[] = [
    EMPTY_SELECTION,
    { expense: "all", income: [], accounts: ["bca"] },
    { expense: [], income: "all", accounts: [] },
    { expense: "all", income: ["i-gaji"], accounts: [] },
    { expense: ["e-bal", "e-food"], income: ["i-bal"], accounts: ["bca", "cash"] },
  ];
  for (const selection of selections) {
    const filters = applySelection(base, selection);
    assert.deepEqual(toSelection(filters, categories), selection);
    assert.equal(filters.search, "kopi");
    assert.equal(filters.period, "last");
  }
});

test("applying a new selection drops an old wholeType", () => {
  const before = select({ expense: "all", income: ["i-bal"] });
  const after = applySelection(before, { ...EMPTY_SELECTION, expense: ["e-food"] });
  assert.equal(after.wholeType, undefined);
  assert.deepEqual(after.categoryIds, ["e-food"]);
});

test("a desktop type filter narrowed to one category is just that category", () => {
  const filters = { ...base, type: "expense", categoryIds: ["e-food"] };
  assert.deepEqual(toSelection(filters, categories).expense, ["e-food"]);
});

test("a whole type is one chip; removing chips one by one ends with no filter", () => {
  let filters = select({ expense: "all", income: ["i-bal"], accounts: ["cash"] });
  const labels = () => filterChips(filters, categories, accounts).map((c) => c.label);
  assert.deepEqual(labels(), ["Semua pengeluaran", "Balancing", "Cash"]);

  filters = removeChip(filters, filterChips(filters, categories, accounts)[0], categories);
  assert.deepEqual(labels(), ["Balancing", "Cash"]);
  assert.equal(filters.wholeType, undefined);

  filters = removeChip(filters, filterChips(filters, categories, accounts)[0], categories);
  filters = removeChip(filters, filterChips(filters, categories, accounts)[0], categories);
  assert.deepEqual(labels(), []);
  assert.equal(filters.type, "all");
});

test("toggling an item adds, removes, and leaves the rest when all were selected", () => {
  const ids = ["e-bal", "e-food"];
  assert.deepEqual(toggleItem([], "e-bal", ids), ["e-bal"]);
  assert.deepEqual(toggleItem(["e-bal"], "e-bal", ids), []);
  assert.deepEqual(toggleItem("all", "e-bal", ids), ["e-food"]);
});
