import { createClient, getAuthUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import Link from "next/link";
import { PAYDAY } from "@/lib/cycle";
import { cn } from "@/lib/utils";
import { createTelegramLink } from "./actions";
import { ChangePasswordForm } from "./change-password-form";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) {
    redirect("/login");
  }

  // Fetch profile untuk cek telegram_id
  const { data: profile } = await supabase
    .from("profiles")
    .select("telegram_id, full_name")
    .eq("user_id", user.id)
    .single();

  const { error } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan</h1>
      </div>

      {/* Link success/errors are now reported by the bot; only link creation can fail here */}
      {error === "failed" && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          ❌ Gagal menghubungkan akun. Coba lagi nanti.
        </div>
      )}

      <div className="grid gap-4 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Email</span>
              <span className="text-sm font-medium">{user.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">ID Pengguna</span>
              <span className="text-xs font-mono text-muted-foreground">{user.id.slice(0, 8)}...</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Siklus gajian</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Gajian tiap tanggal {PAYDAY}</p>
                <p className="text-xs text-muted-foreground">
                  Satu siklus: tanggal {PAYDAY} sampai {PAYDAY - 1} bulan berikutnya. Dipakai di
                  halaman Siklus dan &quot;Aman dibelanjakan&quot; di Beranda.
                </p>
              </div>
              <Link
                href="/cycles"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0 max-md:h-10")}
              >
                Lihat siklus
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Keamanan</CardTitle>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tampilan</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Tema</p>
                <p className="text-xs text-muted-foreground">Pilih mode terang atau gelap</p>
              </div>
              <ModeToggle />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Integrasi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Telegram Bot</p>
                <p className="text-xs text-muted-foreground">
                  {profile?.telegram_id
                    ? `ID: ${profile.telegram_id}`
                    : "Belum terhubung — klik Hubungkan, lalu tekan Start di bot"}
                </p>
              </div>
              {profile?.telegram_id ? (
                <span className="text-xs text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                  ✅ Terhubung
                </span>
              ) : (
                <form action={createTelegramLink}>
                  <Button type="submit" size="sm">
                    Hubungkan
                  </Button>
                </form>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
