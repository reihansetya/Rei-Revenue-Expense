import { Telegraf } from "telegraf";
import {
  handleStart,
  handleHelp,
  handleLink,
  handleExpense,
  handleIncome,
  handleTransfer,
  handleBalance,
  handleSummary,
  handleCategories,
  handleCancel,
  handleUndo,
  handleBudget,
  handleBills,
  handleFavorites,
  handleCallback,
  handleTextMessage,
} from "./commands";
import { Context } from "telegraf";
import rateLimit from "telegraf-ratelimit";

// Konfigurasi rate limit: 1 pesan per 2 detik
const limitConfig = {
  window: 2000,
  limit: 1,
  onLimitExceeded: (ctx: Context) =>
    ctx.reply("⚠️ Terlalu cepat! Mohon tunggu sebentar."),
};

if (!process.env.TELEGRAM_BOT_TOKEN) {
  throw new Error("TELEGRAM_BOT_TOKEN is required");
}

export const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// Pasang Rate Limiting di urutan pertama
bot.use(rateLimit(limitConfig));

bot.start(handleStart);
bot.help(handleHelp);
bot.command("link", handleLink);
bot.command("expense", handleExpense);
bot.command("income", handleIncome);
bot.command("transfer", handleTransfer);
bot.command("balance", handleBalance);
bot.command("summary", handleSummary);
bot.command("categories", handleCategories);
bot.command("cancel", handleCancel);
bot.command("undo", handleUndo);
bot.command("budget", handleBudget);
bot.command("tagihan", handleBills);
bot.command("fav", handleFavorites);

bot.on("callback_query", handleCallback);
bot.on("text", handleTextMessage);

export async function setupBotCommands() {
  await bot.telegram.setMyCommands([
    { command: "start", description: "Mulai bot & panduan" },
    {
      command: "expense",
      description: "Catat pengeluaran (format: /expense 50rb makan)",
    },
    {
      command: "income",
      description: "Catat pemasukan (format: /income 5jt gaji)",
    },
    {
      command: "transfer",
      description: "Transfer antar akun (format: /transfer 50k BCA GoPay)",
    },
    { command: "fav", description: "Catat transaksi favorit (yang sering dicatat)" },
    { command: "balance", description: "Cek saldo semua dompet" },
    { command: "categories", description: "Lihat daftar kategori tersedia" },
    { command: "summary", description: "Ringkasan transaksi bulan ini" },
    { command: "budget", description: "Cek pemakaian budget siklus ini" },
    { command: "tagihan", description: "Daftar tagihan & jatuh tempo" },
    { command: "cancel", description: "Batalkan wizard aktif" },
    { command: "undo", description: "Hapus input terakhir dari Telegram" },
    { command: "link", description: "Hubungkan akun Telegram" },
    { command: "help", description: "Bantuan penggunaan" },
  ]);
}

bot.catch((err) => {
  console.error("Bot error:", err);
});
