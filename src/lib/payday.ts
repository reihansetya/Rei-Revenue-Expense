import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_PAYDAY, isValidPayday } from "./cycle";

const UNDEFINED_COLUMN = "42703";

/**
 * Day of the month the user is paid. Works with the session client and the service-role one (bot, cron).
 * Throws when it can't be read: a guessed payday would show totals for the wrong dates.
 */
export async function loadPayday(supabase: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await supabase
    .from("profiles")
    .select("payday")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    // payday.sql not run yet: everyone is still on the default
    if (error.code === UNDEFINED_COLUMN) return DEFAULT_PAYDAY;
    console.error("loadPayday failed:", error);
    throw new Error("Gagal memuat tanggal gajian");
  }
  return isValidPayday(data?.payday) ? data.payday : DEFAULT_PAYDAY;
}
