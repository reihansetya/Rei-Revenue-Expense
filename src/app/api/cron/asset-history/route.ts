import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Saves every finished day's balance per wallet, for every user (save_asset_history,
 * catatan/migrations/asset-history.sql).
 * Scheduled in vercel.json: daily 17:30 UTC = 00:30 WIB. A missed night is caught up by the
 * next run, and running it twice changes nothing.
 * Same auth as weekly-recap: "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Service role: a cron has no user session and saves every user's wallets
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  const { data, error } = await supabase.rpc("save_asset_history");
  if (error) {
    console.error("Saving asset history failed:", error);
    return NextResponse.json({ error: "Failed to save asset history" }, { status: 500 });
  }
  return NextResponse.json({ saved: data });
}
