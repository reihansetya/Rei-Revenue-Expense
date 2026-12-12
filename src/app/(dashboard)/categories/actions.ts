"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { addDays } from "@/lib/cycle";
import { todayWIB } from "@/lib/utils";

export async function getCategories() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", user.id)
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Error fetching categories:", error);
    return [];
  }

  return data;
}

const USAGE_DAYS = 90;

/** How often each category was used in the last 90 days: { [categoryId]: count }. */
export async function getCategoryUsage(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return {};

  // Newest first, so if the 1000-row cap is ever hit the counts reflect recent habits
  const { data, error } = await supabase
    .from("transactions")
    .select("category_id")
    .eq("user_id", user.id)
    .not("category_id", "is", null)
    .gte("date", addDays(todayWIB(), -USAGE_DAYS))
    .order("date", { ascending: false });

  if (error) {
    console.error("Error fetching category usage:", error);
    return {};
  }

  const usage: Record<string, number> = {};
  for (const { category_id } of data) {
    if (category_id) usage[category_id] = (usage[category_id] ?? 0) + 1;
  }
  return usage;
}

export async function createCategory(formData: FormData) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  const name = formData.get("name") as string;
  const type = formData.get("type") as string;
  const icon = formData.get("icon") as string || "tag";
  const color = formData.get("color") as string || "#3B82F6";
  const budgetStr = formData.get("budget");
  const budget = budgetStr ? Number(budgetStr) : null;

  const { error } = await supabase.from("categories").insert({
    user_id: user.id,
    name,
    type,
    icon,
    color,
    budget,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/");
  return { success: true };
}

export async function updateCategory(id: string, formData: FormData) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  const name = formData.get("name") as string;
  const type = formData.get("type") as string;
  const icon = formData.get("icon") as string || "tag";
  const color = formData.get("color") as string || "#3B82F6";
  const budgetStr = formData.get("budget");
  const budget = budgetStr ? Number(budgetStr) : null;

  const { error } = await supabase
    .from("categories")
    .update({ name, type, icon, color, budget })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/");
  return { success: true };
}
