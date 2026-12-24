import { test } from "node:test";
import assert from "node:assert/strict";
import { groupTransferWallets, summarizeTransfers } from "./transfer-routes";
import type { WalletLike } from "./wallet-order";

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

const row = (from: string, to: string, at: string) => ({
  from_account_id: from,
  to_account_id: to,
  created_at: at,
});

test("summarizeTransfers: newest use per side", () => {
  const history = summarizeTransfers([
    row("jago", "bibit", "2026-12-20T03:00:00Z"),
    row("bca", "gopay", "2026-12-18T03:00:00+00:00"),
    row("jago", "bibit", "2026-12-01T03:00:00Z"),
    row("jago", "gopay", "2026-12-19T03:00:00Z"),
  ]);
  assert.equal(history.lastUsed.from.jago, "2026-12-20T03:00:00.000Z");
  assert.equal(history.lastUsed.from.bca, "2026-12-18T03:00:00.000Z");
  assert.equal(history.lastUsed.to.gopay, "2026-12-19T03:00:00.000Z");
  assert.equal(history.lastUsed.to.jago, undefined);
});

test("groupTransferWallets: wallets, investments and allocated apart, other side excluded", () => {
  const accounts = [
    acc("jago", { balance: 1_000_000 }),
    acc("bibit", { type: "investment", balance: 5_000_000 }),
    acc("emas", { type: "investment", balance: 1_000_000 }),
    acc("cash", { type: "cash", balance: 50_000 }),
    acc("sewa", { is_allocated: true, balance: 9_000_000 }),
    acc("deposito", { type: "investment", is_allocated: true, balance: 1_000_000 }),
    acc("gopay", { type: "ewallet", balance: 10_000 }),
    acc("bca", { balance: 200_000 }),
    acc("krom", { balance: 300_000 }),
  ];
  const lastUsed = {
    bca: "2026-12-20T00:00:00.000Z",
    cash: "2026-12-10T00:00:00.000Z",
    emas: "2026-12-21T00:00:00.000Z",
    deposito: "2026-12-01T00:00:00.000Z",
  };
  const groups = groupTransferWallets(accounts, lastUsed, "jago");
  // Last used first, then by balance
  assert.deepEqual(ids(groups.wallet), ["bca", "cash", "krom", "gopay"]);
  assert.deepEqual(ids(groups.investment), ["emas", "bibit"]);
  assert.deepEqual(ids(groups.allocated), ["deposito", "sewa"]);
});

test("groupTransferWallets: no history orders by balance", () => {
  const accounts = [acc("cash", { balance: 50_000 }), acc("bca", { balance: 200_000 })];
  for (const lastUsed of [{}, null]) {
    assert.deepEqual(ids(groupTransferWallets(accounts, lastUsed).wallet), ["bca", "cash"]);
  }
});
