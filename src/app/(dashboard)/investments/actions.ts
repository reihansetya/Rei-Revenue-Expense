"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { Account, GoldPrice, InvestmentGainLoss } from "@/types";

export async function getInvestmentAccounts(): Promise<Account[]> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "investment")
    .order("created_at", { ascending: true });

  if (error) return [];
  return data || [];
}

/**
 * Fix a typo in a gold account's grams or capital (modal).
 * Capital is balance - sum(gain_loss), so shifting the balance by the difference changes
 * the capital while keeping the gain/loss history intact. The next sync revalues the balance.
 */
export async function updateGoldHolding(
  accountId: string,
  grams: number,
  invested: number,
): Promise<{ success?: boolean; error?: string }> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };
  if (!(grams >= 0) || !(invested >= 0)) return { error: "Gram dan modal tidak valid" };

  const { data: account, error: fetchError } = await supabase
    .from("accounts")
    .select("balance, gold_brand, investment_balance_logs(gain_loss)")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !account?.gold_brand) return { error: "Akun emas tidak ditemukan" };

  const logs = (account.investment_balance_logs as { gain_loss: number }[]) || [];
  const totalGainLoss = logs.reduce((sum, log) => sum + Number(log.gain_loss), 0);
  const currentInvested = Number(account.balance) - totalGainLoss;

  const { error } = await supabase
    .from("accounts")
    .update({
      gold_grams: grams,
      balance: Number(account.balance) + (invested - currentInvested),
    })
    .eq("id", accountId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/investments");
  revalidatePath("/accounts");
  revalidatePath("/");
  return { success: true };
}

// Latest price per brand. ponytail: reads the newest 10 rows, enough while there are 2 brands.
export async function getLatestGoldPrices(): Promise<GoldPrice[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("gold_prices")
    .select("brand, price_date, sell_price, buyback_price")
    .order("price_date", { ascending: false })
    .limit(10);

  if (error) return [];
  const latest = new Map<string, GoldPrice>();
  for (const row of data || []) {
    if (!latest.has(row.brand)) latest.set(row.brand, row as GoldPrice);
  }
  return [...latest.values()];
}

export async function getInvestmentGainLoss(): Promise<InvestmentGainLoss[]> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  const { data: accounts, error } = await supabase
    .from("accounts")
    .select(`id, name, balance, investment_balance_logs(gain_loss)`)
    .eq("user_id", user.id)
    .eq("type", "investment");

  if (error) return [];

  return (accounts || []).map((account) => {
    const logs = (account.investment_balance_logs as { gain_loss: number }[]) || [];
    const totalGainLoss = logs.reduce((sum, log) => sum + Number(log.gain_loss), 0);
    const currentBalance = Number(account.balance);
    const totalInvested = currentBalance - totalGainLoss;
    const percentage = totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;

    return {
      account_id: account.id,
      account_name: account.name,
      current_balance: currentBalance,
      total_invested: totalInvested,
      total_gain_loss: totalGainLoss,
      gain_loss_percentage: parseFloat(percentage.toFixed(2)),
    };
  });
}
