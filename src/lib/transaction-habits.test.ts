import { test } from "node:test";
import assert from "node:assert/strict";
import { groupFrequent, normalizeNote, pickMostCommon, type HistoryRow } from "./transaction-habits";

const row = (over: Partial<HistoryRow>): HistoryRow => ({
  type: "expense",
  amount: 25000,
  description: "Kopi",
  category_id: "cat-food",
  account_id: "acc-gopay",
  ...over,
});

test("normalizeNote ignores case and extra spaces", () => {
  assert.equal(normalizeNote("  Kopi   Kenangan "), "kopi kenangan");
  assert.equal(normalizeNote(null), "");
});

test("groupFrequent needs two of the same note, amount and category", () => {
  const result = groupFrequent([
    row({ description: "kopi", account_id: "acc-bca" }), // newest
    row({ description: "Kopi " }),
    row({ amount: 30000 }), // other amount: its own group, seen once
    row({ category_id: null }), // other category: its own group, seen once
    row({ description: "Parkir", amount: 2000 }),
  ]);

  assert.equal(result.length, 1);
  assert.deepEqual(result[0], {
    type: "expense",
    amount: 25000,
    description: "kopi", // spelling and account of the newest row
    categoryId: "cat-food",
    accountId: "acc-bca",
    count: 2,
  });
});

test("groupFrequent sorts by count, then by recency, and skips empty notes", () => {
  const result = groupFrequent([
    row({ description: "Parkir", amount: 2000 }),
    row({ description: "Kopi" }),
    row({ description: "Parkir", amount: 2000 }),
    row({ description: "Kopi" }),
    row({ description: "Bensin", amount: 20000 }),
    row({ description: "Bensin", amount: 20000 }),
    row({ description: "Bensin", amount: 20000 }),
    row({ description: "  " }),
    row({ description: "  " }),
  ]);

  assert.deepEqual(
    result.map((r) => r.description),
    ["Bensin", "Parkir", "Kopi"],
  );
});

test("pickMostCommon breaks ties by recency", () => {
  assert.equal(pickMostCommon(["a", "b", "b"]), "b");
  assert.equal(pickMostCommon(["a", "b", "a", "b"]), "a");
  assert.equal(pickMostCommon([]), null);
});
