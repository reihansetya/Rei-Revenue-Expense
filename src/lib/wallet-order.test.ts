import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canAutoSelect,
  entryDateLabel,
  groupWallets,
  isLowBalance,
  lastUsedLabel,
  unusedLabel,
  walletInitials,
  type WalletLike,
} from "./wallet-order";

const acc = (id: string, over: Partial<WalletLike> = {}): WalletLike => ({
  id,
  name: id,
  type: "bank",
  balance: 100_000,
  is_allocated: false,
  created_at: "2026-01-01T00:00:00Z",
  ...over,
});

const ids = (list: WalletLike[]) => list.map((a) => a.id);

const accounts = [
  acc("jago", { balance: 1_295_826 }),
  acc("cash", { type: "cash", balance: 113_000 }),
  acc("gopay", { type: "ewallet", balance: 13_150 }),
  acc("bca", { balance: 204_735 }),
  acc("krom", { balance: 150_000 }),
  acc("bibit", { type: "investment", balance: 5_000_000 }),
  acc("deposito", { balance: 9_000_000, is_allocated: true }),
];

test("expense: last used first, investment and allocated kept out of the cards", () => {
  const groups = groupWallets(
    accounts,
    {
      gopay: "2026-12-18T03:00:00.000Z",
      jago: "2026-12-21T05:06:00.000Z",
      cash: "2026-12-21T01:16:00.000Z",
      bibit: "2026-12-21T06:00:00.000Z",
      deposito: "2026-12-21T07:00:00.000Z",
    },
    "expense",
  );
  assert.deepEqual(ids(groups.recent), ["jago", "cash", "gopay"]);
  assert.deepEqual(ids(groups.unused), ["bca", "krom"]);
  assert.deepEqual(ids(groups.investment), ["bibit"]);
  assert.deepEqual(ids(groups.allocated), ["deposito"]);
  assert.deepEqual(ids(groups.topCards), ["jago", "cash", "gopay"]);
  assert.equal(groups.defaultId, "jago");
});

test("income has its own order; an investment used for income is a normal wallet", () => {
  const groups = groupWallets(
    accounts,
    { bibit: "2026-12-20T00:00:00.000Z", bca: "2026-12-01T00:00:00.000Z" },
    "income",
  );
  assert.deepEqual(ids(groups.recent), ["bibit", "bca"]);
  assert.deepEqual(ids(groups.investment), []);
  // Cards are topped up by balance when fewer than three were used
  assert.deepEqual(ids(groups.topCards), ["bibit", "bca", "jago"]);
});

test("cold start (no history, or the RPC failed) orders by balance", () => {
  for (const lastUsed of [{}, null]) {
    const groups = groupWallets(accounts, lastUsed, "expense");
    assert.deepEqual(ids(groups.recent), []);
    assert.deepEqual(ids(groups.topCards), ["jago", "bca", "krom"]);
    assert.equal(groups.defaultId, "jago");
  }
});

test("no usable wallet gives no default", () => {
  const groups = groupWallets([acc("d", { is_allocated: true })], {}, "expense");
  assert.equal(groups.defaultId, null);
});

test("allocated money is never auto-selected for an expense", () => {
  const deposito = acc("deposito", { is_allocated: true });
  assert.equal(canAutoSelect(deposito, "expense"), false);
  assert.equal(canAutoSelect(deposito, "income"), true);
  assert.equal(canAutoSelect(undefined, "income"), false);
});

test("low balance is below Rp 1.000", () => {
  assert.equal(isLowBalance({ balance: 633 }), true);
  assert.equal(isLowBalance({ balance: "1000" }), false);
});

test("initials", () => {
  assert.equal(walletInitials("Jago", "bank"), "JG");
  assert.equal(walletInitials("Gopay", "ewallet"), "GP");
  assert.equal(walletInitials("ShopeePay", "ewallet"), "SP");
  assert.equal(walletInitials("Dana", "ewallet"), "DN");
  assert.equal(walletInitials("BCA", "bank"), "BCA");
  assert.equal(walletInitials("Krom Dompet", "bank"), "KR");
  assert.equal(walletInitials("Dompet utama", "cash"), "Rp");
});

test("last used label on the WIB calendar", () => {
  const now = new Date("2026-12-21T08:00:00Z"); // 15.00 WIB
  assert.equal(lastUsedLabel("2026-12-21T05:06:00Z", now), "tadi 12.06");
  // 23.30 UTC on the 20th is already the 21st in WIB
  assert.equal(lastUsedLabel("2026-12-20T23:30:00Z", now), "tadi 06.30");
  assert.equal(lastUsedLabel("2026-12-20T05:00:00Z", now), "kemarin");
  assert.equal(lastUsedLabel("2026-12-18T05:00:00Z", now), "18 Des");
  assert.match(lastUsedLabel("2025-12-18T05:00:00Z", now), /2025/);
});

test("unused label", () => {
  const now = new Date("2026-12-21T00:00:00Z");
  assert.equal(unusedLabel("2026-12-15T00:00:00Z", "full", now), "baru ditambahkan");
  assert.equal(unusedLabel("2026-10-01T00:00:00Z", "full", now), "belum pernah dipakai");
  assert.equal(unusedLabel("2026-12-15T00:00:00Z", "short", now), "baru");
  assert.equal(unusedLabel("2026-10-01T00:00:00Z", "short", now), "belum dipakai");
});

test("entry date label", () => {
  assert.equal(entryDateLabel("2026-12-21", "2026-12-21"), "hari ini");
  assert.equal(entryDateLabel("2026-12-20", "2026-12-21"), "kemarin");
  assert.equal(entryDateLabel("2026-12-14", "2026-12-21"), "Sen, 14 Des");
});
