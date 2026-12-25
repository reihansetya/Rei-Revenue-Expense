import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDashboardData } from "@/lib/dashboard-data";
import type { DataResource } from "@/lib/fetch-data";
import { loadPayday } from "@/lib/payday";
import {
  loadAccountLastUsed,
  loadAccounts,
  loadAssetHistory,
  loadBills,
  loadCategories,
  loadCategoryUsage,
  loadTransactionsBetween,
} from "@/lib/read-data";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { getFrequentTransactions } from "@/lib/transaction-habits";

type Loader = (supabase: SupabaseClient, userId: string, params: URLSearchParams) => Promise<unknown>;

const LOADERS: Record<DataResource, Loader> = {
  accounts: loadAccounts,
  "asset-history": (supabase) => loadAssetHistory(supabase),
  bills: loadBills,
  categories: loadCategories,
  "category-usage": loadCategoryUsage,
  favorites: (supabase, userId) => getFrequentTransactions(supabase, userId),
  "account-last-used": (supabase) => loadAccountLastUsed(supabase),
  "cycle-transactions": (supabase, userId, params) =>
    loadTransactionsBetween(supabase, userId, params.get("from"), params.get("to")),
  payday: loadPayday,
  dashboard: (supabase, _userId, params) =>
    loadDashboardData(supabase, params.get("date") ?? undefined),
};

/**
 * Reads for the React Query hooks. Not Server Actions: Next.js runs those one at a time per
 * browser, so a page needing several of them waits for each in turn. GETs run in parallel.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ resource: string }> },
) {
  const { resource } = await params;
  if (!Object.hasOwn(LOADERS, resource)) {
    return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });
  }

  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir, silakan masuk lagi" }, { status: 401 });
  }

  const startedAt = performance.now();
  try {
    const data = await LOADERS[resource as DataResource](
      supabase,
      user.id,
      request.nextUrl.searchParams,
    );
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "private, no-store",
        // Shown in the browser's Network tab under Timing
        "Server-Timing": `db;dur=${(performance.now() - startedAt).toFixed(1)}`,
      },
    });
  } catch (error) {
    console.error(`GET /api/data/${resource} failed:`, error);
    return NextResponse.json({ error: "Gagal memuat data" }, { status: 500 });
  }
}
