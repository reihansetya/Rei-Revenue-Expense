"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isValidPayday } from "@/lib/cycle";
import { loadPayday } from "@/lib/payday";
import { createClient, getAuthUser } from "@/lib/supabase/server";

const LINK_TOKEN_TTL_MS = 10 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 6; // same as the register page

// Supabase Auth error codes -> what to tell the user
const PASSWORD_ERRORS: Record<string, string> = {
  same_password: "Password baru harus berbeda dari password lama",
  weak_password: "Password baru terlalu lemah, coba yang lebih panjang atau campur huruf dan angka",
  reauthentication_needed: "Demi keamanan, keluar lalu masuk lagi sebelum mengganti password",
  over_request_rate_limit: "Terlalu banyak percobaan, coba lagi beberapa menit lagi",
};

export async function changePassword(
  formData: FormData,
): Promise<{ success: boolean; error?: string }> {
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");

  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return { success: false, error: `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter` };
  }
  if (newPassword === currentPassword) {
    return { success: false, error: PASSWORD_ERRORS.same_password };
  }

  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user?.email) return { success: false, error: "Sesi berakhir, silakan masuk lagi" };

  // Proves the old password, and the fresh session it creates counts as a "recent sign-in",
  // so Supabase's secure password change does not ask for an emailed code
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (signInError) {
    return {
      success: false,
      error: PASSWORD_ERRORS[signInError.code ?? ""] ?? "Password lama salah",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    console.error("changePassword failed:", error.code, error.message);
    return {
      success: false,
      error: PASSWORD_ERRORS[error.code ?? ""] ?? "Gagal mengganti password, coba lagi",
    };
  }

  return { success: true };
}

export async function getPayday(): Promise<number> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) throw new Error("Sesi berakhir, silakan masuk lagi");
  return loadPayday(supabase, user.id);
}

export async function savePayday(payday: number): Promise<{ success: boolean; error?: string }> {
  if (!isValidPayday(payday)) return { success: false, error: "Tanggal gajian tidak valid" };

  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return { success: false, error: "Sesi berakhir, silakan masuk lagi" };

  const { error } = await supabase.from("profiles").update({ payday }).eq("user_id", user.id);
  if (error) {
    console.error("savePayday failed:", error);
    return { success: false, error: "Gagal menyimpan tanggal gajian" };
  }

  revalidatePath("/settings");
  return { success: true };
}

// Linking starts from the logged-in web session: the token proves ownership of this
// account, and the bot takes the Telegram ID from Telegram itself (never from a URL).
export async function createTelegramLink() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) redirect("/login");

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  const token = randomBytes(16).toString("hex");

  const { error } = await supabase
    .from("profiles")
    .update({
      link_token: token,
      link_token_expires_at: new Date(Date.now() + LINK_TOKEN_TTL_MS).toISOString(),
    })
    .eq("user_id", user.id);

  if (error || !botUsername) redirect("/settings?error=failed");

  redirect(`https://t.me/${botUsername}?start=${token}`);
}
