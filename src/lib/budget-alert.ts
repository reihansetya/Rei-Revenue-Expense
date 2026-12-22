import type { SupabaseClient } from "@supabase/supabase-js";
import { formatRupiah } from "./telegram/utils";
import { todayWIB } from "./utils";
import { cycleShortRange, getCycleRange } from "./cycle";
import { loadPayday } from "./payday";

// Highest first: a single expense that jumps past several thresholds sends one alert
const ALERT_THRESHOLDS = [100, 80];

// Budgets run per payday cycle, like the dashboard and the Siklus page.
// Payday cycle of a YYYY-MM-DD date: first/last day and a label like "siklus 28 Nov – 27 Des"
function cycleOf(date: string, payday: number) {
  const { start, end } = getCycleRange(date, payday);
  return { start, end, label: `siklus ${cycleShortRange(start)}` };
}

/**
 * Call right after an expense is saved. Returns an alert message when this expense
 * pushed the category's total for its payday cycle across a threshold, otherwise null.
 * Stateless: "crossed" = total before this expense < threshold <= total after it,
 * so each threshold fires once per cycle without storing what was already sent.
 */
export async function getBudgetAlert(
  supabase: SupabaseClient,
  params: { userId: string; categoryId: string; date: string; amount: number },
): Promise<string | null> {
  const { userId, categoryId, date, amount } = params;
  // The expense is already saved: failing to read the payday only skips the alert
  const payday = await loadPayday(supabase, userId).catch(() => null);
  if (payday === null) return null;
  const period = cycleOf(date, payday);

  const [{ data: category }, { data: rows }] = await Promise.all([
    supabase
      .from("categories")
      .select("name, icon, budget")
      .eq("id", categoryId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("transactions")
      .select("amount")
      .eq("user_id", userId)
      .eq("category_id", categoryId)
      .eq("type", "expense")
      .gte("date", period.start)
      .lte("date", period.end),
  ]);

  const budget = Number(category?.budget);
  if (!category || !budget || budget <= 0) return null;

  // Total already includes the expense that was just saved
  const total = (rows || []).reduce((sum, r) => sum + Number(r.amount), 0);
  const previous = total - amount;
  const crossed = ALERT_THRESHOLDS.find((t) => {
    const limit = (budget * t) / 100;
    return previous < limit && total >= limit;
  });
  if (!crossed) return null;

  const name = `${category.icon ?? ""} ${category.name}`.trim();
  const percentage = Math.floor((total / budget) * 100);

  if (crossed === 100) {
    return (
      `🚨 Budget ${name} terlampaui (${period.label})\n` +
      `${formatRupiah(total)} dari ${formatRupiah(budget)} — lebih ${formatRupiah(total - budget)}`
    );
  }
  return (
    `⚠️ Budget ${name} sudah ${percentage}% terpakai (${period.label})\n` +
    `${formatRupiah(total)} dari ${formatRupiah(budget)} — sisa ${formatRupiah(budget - total)}`
  );
}

/**
 * Status of every budgeted category for the running payday cycle, WIB (/budget, weekly recap).
 * Returns null when the user has no budgets.
 */
export async function getBudgetStatus(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const period = cycleOf(todayWIB(), await loadPayday(supabase, userId));

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, icon, budget")
    .eq("user_id", userId)
    .eq("type", "expense")
    .gt("budget", 0)
    .order("name");

  if (!categories || categories.length === 0) return null;

  const { data: rows } = await supabase
    .from("transactions")
    .select("category_id, amount")
    .eq("user_id", userId)
    .eq("type", "expense")
    .in("category_id", categories.map((c) => c.id))
    .gte("date", period.start)
    .lte("date", period.end);

  const totalByCategory = new Map<string, number>();
  (rows || []).forEach((r) => {
    totalByCategory.set(r.category_id, (totalByCategory.get(r.category_id) || 0) + Number(r.amount));
  });

  const lines = categories.map((c) => {
    const budget = Number(c.budget);
    const total = totalByCategory.get(c.id) || 0;
    const percentage = Math.floor((total / budget) * 100);
    const status = percentage >= 100 ? "🚨" : percentage >= 80 ? "⚠️" : "✅";
    return (
      `${status} ${c.icon ?? ""} ${c.name}: ${percentage}%\n` +
      `    ${formatRupiah(total)} / ${formatRupiah(budget)}`
    );
  });

  return `📊 Budget ${period.label}\n\n${lines.join("\n\n")}`;
}
