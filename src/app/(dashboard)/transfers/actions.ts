"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { Transfer } from "@/types";
import { getTransferType } from "@/lib/utils";
import { parseGrams } from "@/lib/gold";
import { summarizeTransfers, type TransferHistory } from "@/lib/transfer-routes";

/**
 * Mengambil semua transfer milik user yang login
 * Diurutkan berdasarkan tanggal terbaru
 */
export async function getTransfers(filters?: {
  startDate?: string;
  endDate?: string;
}): Promise<Transfer[]> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  let query = supabase
    .from("transfers")
    .select(
      `
      *,
      from_account:accounts!transfers_from_account_id_fkey (
        id,
        name,
        type,
        icon,
        color
      ),
      to_account:accounts!transfers_to_account_id_fkey (
        id,
        name,
        type,
        icon,
        color
      )
    `,
    )
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  // Filter tanggal (opsional)
  if (filters?.startDate) {
    query = query.gte("date", filters.startDate);
  }
  if (filters?.endDate) {
    query = query.lte("date", filters.endDate);
  }

  const { data, error } = await query.limit(50);

  if (error) {
    console.error("Error fetching transfers:", error);
    return [];
  }

  return data || [];
}

/**
 * Recent routes and when each wallet last sent/received a transfer, for the transfer form.
 * The newest 100 transfers are plenty for a few route chips and the wallet order.
 */
export async function getTransferHistory(): Promise<TransferHistory | null> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return null;

  const { data, error } = await supabase
    .from("transfers")
    .select("from_account_id, to_account_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Error fetching transfer history:", error);
    return null;
  }
  return summarizeTransfers(data ?? []);
}

/**
 * Membuat transfer baru
 * Trigger database akan otomatis update saldo kedua akun
 */
export async function createTransfer(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
}> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Tidak terautentikasi" };

  // Extract form data
  const from_account_id = formData.get("from_account_id") as string;
  const to_account_id = formData.get("to_account_id") as string;
  const amount = parseFloat(formData.get("amount") as string);
  const date = formData.get("date") as string;
  const description = formData.get("description") as string;
  // Empty = estimated by the DB trigger (fill_transfer_gold_grams) for gold accounts
  const gold_grams = parseGrams(formData.get("gold_grams")) || null;

  // Validasi
  if (!from_account_id || !to_account_id) {
    return { error: "Pilih dompet sumber dan tujuan" };
  }

  if (from_account_id === to_account_id) {
    return { error: "Dompet sumber dan tujuan tidak boleh sama" };
  }

  if (!amount || amount <= 0) {
    return { error: "Jumlah harus lebih dari 0" };
  }

  if (!date) {
    return { error: "Tanggal harus diisi" };
  }

  // Cek saldo akun sumber dan ambil tipe kedua akun
  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, balance, name, type")
    .in("id", [from_account_id, to_account_id])
    .eq("user_id", user.id);

  const fromAccount = accounts?.find((a) => a.id === from_account_id);
  const toAccount = accounts?.find((a) => a.id === to_account_id);

  if (fromAccount && fromAccount.balance < amount) {
    return {
      error: `Saldo dompet ${fromAccount.name} tidak mencukupi. Saldo: Rp ${fromAccount.balance.toLocaleString("id-ID")}`,
    };
  }

  // Auto-detect transfer type berdasarkan tipe akun
  const transfer_type = getTransferType(fromAccount?.type, toAccount?.type);

  // Insert transfer (trigger akan otomatis update balance)
  const { error } = await supabase.from("transfers").insert({
    user_id: user.id,
    from_account_id,
    to_account_id,
    amount,
    date,
    description: description || null,
    source: "web",
    transfer_type,
    gold_grams,
  });

  if (error) {
    console.error("Error creating transfer:", error);
    return { error: error.message };
  }

  revalidatePath("/transfers");
  revalidatePath("/");
  revalidatePath("/accounts");
  return { success: true };
}

/**
 * Menghapus transfer
 * Perlu manual reverse balance karena tidak ada trigger untuk DELETE
 */
export async function deleteTransfer(id: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Tidak terautentikasi" };

  // Ambil data transfer sebelum dihapus
  const { data: transfer, error: fetchError } = await supabase
    .from("transfers")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !transfer) {
    return { error: "Transfer tidak ditemukan" };
  }

  // Reverse balance menggunakan RPC function
  const { error: rpcError } = await supabase.rpc("reverse_transfer_balance", {
    p_from_account_id: transfer.from_account_id,
    p_to_account_id: transfer.to_account_id,
    p_amount: transfer.amount,
  });

  if (rpcError) {
    console.error("Error reversing balance:", rpcError);
    // Tetap lanjutkan hapus meski reverse gagal (sesuai dokumen)
  }

  // Hapus record transfer
  const { error } = await supabase
    .from("transfers")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/transfers");
  revalidatePath("/");
  revalidatePath("/accounts");
  return { success: true };
}
