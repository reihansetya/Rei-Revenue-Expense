import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { syncGoldPrices } from "@/lib/gold";

/**
 * Daily gold price sync (Antam & Hartadinata) + revaluation of gold accounts.
 * Scheduled in vercel.json: weekdays 05:00 UTC = 12:00 WIB (1 API request per run).
 * Same auth as weekly-recap: "Authorization: Bearer <CRON_SECRET>"; ?dry=1 fetches the
 * prices (still uses 1 API request) without writing anything.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = request.nextUrl.searchParams.get("dry") === "1";

  // Service role: writes the global price table and revalues every user's gold accounts
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  try {
    const result = await syncGoldPrices(supabase, { dryRun });
    return NextResponse.json({ dryRun, ...result });
  } catch (err) {
    console.error("Gold price sync failed:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
