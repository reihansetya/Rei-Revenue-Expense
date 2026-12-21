import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availableRoutes,
  defaultTransferRoute,
  groupTransferWallets,
  summarizeTransfers,
} from "./transfer-routes";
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

test("summarizeTransfers: distinct routes newest first, last use per side", () => {
  const history = summarizeTransfers([
    row("jago", "bibit", "2026-12-20T03:00:00Z"),
    row("bca", "gopay", "2026-12-18T03:00:00+00:00"),
    row("jago", "bibit", "2026-12-01T03:00:00Z"),
    row("jago", "gopay", "2026-12-19T03:00:00Z"),
  ]);
  assert.deepEqual(
    history.routes.map((r) => `${r.fromId}>${r.toId}`),
    ["jago>bibit", "jago>gopay", "bca>gopay"],
  );
  assert.equal(history.routes[0].lastAt, "2026-12-20T03:00:00.000Z");
  assert.equal(history.lastUsed.from.jago, "2026-12-20T03:00:00.000Z");
  assert.equal(history.lastUsed.from.bca, "2026-12-18T03:00:00.000Z");
  assert.equal(history.lastUsed.to.gopay, "2026-12-19T03:00:00.000Z");
  assert.equal(history.lastUsed.to.jago, undefined);
});

test("availableRoutes drops routes to deleted wallets", () => {
  const { routes } = summarizeTransfers([
    row("jago", "old", "2026-12-20T03:00:00Z"),
    row("jago", "bca", "2026-12-19T03:00:00Z"),
  ]);
  assert.deepEqual(
    availableRoutes(routes, [acc("jago"), acc("bca")]).map((r) => r.toId),
    ["bca"],
  );
});

test("groupTransferWallets: recent by time, rest by balance, allocated apart, other side excluded", () => {
  const accounts = [
    acc("jago", { balance: 1_000_000 }),
    acc("bibit", { type: "investment", balance: 5_000_000 }),
    acc("cash", { type: "cash", balance: 50_000 }),
    acc("sewa", { is_allocated: true, balance: 9_000_000 }),
    acc("bca", { balance: 200_000 }),
  ];
  const lastUsed = { bca: "2026-12-20T00:00:00.000Z", cash: "2026-12-10T00:00:00.000Z" };
  const groups = groupTransferWallets(accounts, lastUsed, "jago");
  assert.deepEqual(ids(groups.recent), ["bca", "cash"]);
  // Investments are ordinary destinations here, not folded away
  assert.deepEqual(ids(groups.others), ["bibit"]);
  assert.deepEqual(ids(groups.allocated), ["sewa"]);
});

test("defaultTransferRoute: newest possible route, else biggest everyday wallet", () => {
  const accounts = [
    acc("jago", { balance: 1_000_000 }),
    acc("bibit", { type: "investment", balance: 5_000_000 }),
    acc("sewa", { is_allocated: true, balance: 9_000_000 }),
    acc("bca", { balance: 200_000 }),
  ];
  const { routes } = summarizeTransfers([
    row("gone", "jago", "2026-12-20T00:00:00Z"),
    row("bca", "bibit", "2026-12-19T00:00:00Z"),
  ]);
  assert.deepEqual(defaultTransferRoute(accounts, routes), { fromId: "bca", toId: "bibit" });
  // Cold start: not the allocated or investment balance, and no guess for Ke
  assert.deepEqual(defaultTransferRoute(accounts, []), { fromId: "jago", toId: "" });
  assert.deepEqual(defaultTransferRoute([], []), { fromId: "", toId: "" });
});
