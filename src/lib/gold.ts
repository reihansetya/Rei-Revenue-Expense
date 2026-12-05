import type { SupabaseClient } from "@supabase/supabase-js";
import type { GoldBrand, GoldPrice } from "@/types";

// brand (ours, stored in DB) -> brand + resource pair at Emas API ID.
// The same brand is sold by several resources at different prices, so always match both.
export const GOLD_BRANDS: Record<GoldBrand, { apiBrand: string; resource: string; label: string }> = {
  ANTAM: { apiBrand: "ANTAM", resource: "antam", label: "Antam" },
  EMASKU: { apiBrand: "EMASKU", resource: "hartadinata", label: "Hartadinata (EMASKU)" },
};

// Form value "1,5" (comma decimal, as typed in the id-ID NumericFormat) -> 1.5; empty -> null
export function parseGrams(raw: FormDataEntryValue | null): number | null {
  const str = String(raw ?? "").trim();
  if (!str) return null;
  const grams = Number(str.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(grams) && grams >= 0 ? grams : null;
}

const API_URL =
  "https://emas.maulanar.my.id/api/prices?weight=1&limit=50&sort_by=updated_at&order=desc";

interface ApiPriceRow {
  brand: string;
  resource: string;
  weight: number;
  sell_price: number;
  buyback_price: number;
  updated_at: string;
}

/**
 * One request returns 1-gram prices for every brand (newest first), so the free quota
 * covers a weekday sync. Throws if the API errors or a brand is missing.
 */
export async function fetchGoldPrices(): Promise<GoldPrice[]> {
  const apiKey = process.env.API_EMAS_KEY;
  if (!apiKey) throw new Error("API_EMAS_KEY is not set");

  const res = await fetch(API_URL, { headers: { "X-API-Key": apiKey }, cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.status !== "success" || !Array.isArray(body.data)) {
    throw new Error(`Gold price API failed: HTTP ${res.status} ${JSON.stringify(body?.data ?? body?.error ?? "")}`);
  }

  const rows = body.data as ApiPriceRow[];
  return (Object.keys(GOLD_BRANDS) as GoldBrand[]).map((brand) => {
    const { apiBrand, resource } = GOLD_BRANDS[brand];
    // Rows are sorted newest first: the first match is the latest price
    const row = rows.find((r) => r.brand === apiBrand && r.resource === resource && Number(r.weight) === 1);
    if (!row) throw new Error(`Gold price API: no 1g price for ${apiBrand}/${resource}`);
    return {
      brand,
      price_date: row.updated_at.slice(0, 10),
      sell_price: Number(row.sell_price),
      buyback_price: Number(row.buyback_price),
    };
  });
}

/**
 * Store today's prices and revalue every gold account at the buyback price.
 * Needs a service-role client: gold_prices has no write policy and
 * revalue_gold_accounts is not executable by users.
 */
export async function syncGoldPrices(supabase: SupabaseClient, { dryRun = false } = {}) {
  const prices = await fetchGoldPrices();
  if (dryRun) return { prices, revalued: {} };

  const { error } = await supabase.from("gold_prices").upsert(prices, { onConflict: "brand,price_date" });
  if (error) throw new Error(`Failed to save gold prices: ${error.message}`);

  const revalued: Record<string, number> = {};
  for (const price of prices) {
    const { data, error: rpcError } = await supabase.rpc("revalue_gold_accounts", {
      p_brand: price.brand,
      p_buyback: price.buyback_price,
    });
    if (rpcError) throw new Error(`Failed to revalue ${price.brand}: ${rpcError.message}`);
    revalued[price.brand] = data as number;
  }

  return { prices, revalued };
}
