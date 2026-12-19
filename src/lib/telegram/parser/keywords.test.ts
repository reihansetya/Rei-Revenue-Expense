import { test } from "node:test";
import assert from "node:assert/strict";
import { findAccountByKeyword, findCategoryByKeyword, matchesKeyword } from "./keywords";
import { parseTransaction } from "./transaction";

test("keywords inside other words no longer match", () => {
  assert.equal(findCategoryByKeyword("beli botol 10k").name, null); // "tol"
  assert.equal(findCategoryByKeyword("beli kursi 200k").name, null); // "rs"
  assert.equal(findCategoryByKeyword("sepatu pair 300k").name, null); // "air"
});

test("whole words, suffixes, numbers and phrases still match", () => {
  assert.equal(findCategoryByKeyword("bayar tol 15k").name, "Transport");
  assert.equal(findCategoryByKeyword("periksa ke RS 200k").name, "Kesehatan");
  assert.equal(findCategoryByKeyword("makanan kucing 50k").name, "Makan");
  assert.equal(findCategoryByKeyword("parkirnya 5rb").name, "Transport");
  assert.equal(findCategoryByKeyword("kopi25k").name, "Makan");
  assert.equal(findCategoryByKeyword("beli paket data 50k").name, "Tagihan");
  assert.equal(findCategoryByKeyword("rumah sakit 300k").name, "Kesehatan");
});

test("matchesKeyword treats regex characters literally", () => {
  assert.equal(matchesKeyword("beli a.b 5k", "a.b"), true);
  assert.equal(matchesKeyword("beli axb 5k", "a.b"), false);
});

test("accounts and income type use whole words too", () => {
  assert.equal(findAccountByKeyword("makan 20k pakai gopay"), "GoPay");
  assert.equal(findAccountByKeyword("beli abcash 20k"), null);
  assert.equal(parseTransaction("gaji 5jt", [], []).type, "income");
  assert.equal(parseTransaction("beli permadani 500k", [], []).type, "expense"); // "dani" ≠ "dana"
});
