"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarDays, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MAX_PAYDAY, cycleLabel, cycleShortRange, getCycleRange } from "@/lib/cycle";
import { cn, todayWIB } from "@/lib/utils";
import { useSavePayday } from "@/queries/payday";

const DAYS = Array.from({ length: MAX_PAYDAY }, (_, i) => i + 1);

const runningCycle = (payday: number) => getCycleRange(todayWIB(), payday).start;

export function PaydaySetting({ initialPayday }: { initialPayday: number }) {
  const [payday, setPayday] = useState(initialPayday);
  const [draft, setDraft] = useState(initialPayday);
  const [open, setOpen] = useState(false);
  const mutation = useSavePayday();
  const changed = draft !== payday;

  function openDialog() {
    setDraft(payday);
    setOpen(true);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!changed || mutation.isPending) return;
    // On failure the dialog stays open with the chosen day, so saving can be retried
    mutation.mutate(draft, {
      onSuccess: () => {
        setPayday(draft);
        setOpen(false);
      },
    });
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted" aria-hidden>
          <CalendarDays className="size-5 text-muted-foreground" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Gajian tiap tanggal {payday}</p>
          <p className="text-xs text-muted-foreground">
            Siklus berjalan: {cycleShortRange(runningCycle(payday))}
          </p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 max-md:h-10" onClick={openDialog}>
          Ubah
        </Button>
      </div>
      <Link
        href="/cycles"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2.5 text-muted-foreground max-md:h-10")}
      >
        Lihat siklus
        <ArrowRight className="size-4" aria-hidden />
      </Link>

      {/* Stays open while saving */}
      <Dialog open={open} onOpenChange={(next) => !mutation.isPending && setOpen(next)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form onSubmit={save} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Tanggal gajian</DialogTitle>
              <DialogDescription>Siklus baru dimulai di tanggal ini setiap bulan.</DialogDescription>
            </DialogHeader>

            {/* Native radios: arrow keys move between days */}
            <fieldset disabled={mutation.isPending} className="grid grid-cols-7 gap-1.5 disabled:opacity-60">
              <legend className="sr-only">Pilih tanggal gajian</legend>
              {DAYS.map((day) => (
                <label
                  key={day}
                  className="relative flex h-11 cursor-pointer items-center justify-center rounded-lg bg-muted/50 text-sm font-medium tabular-nums transition-colors hover:bg-muted has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background"
                >
                  <input
                    type="radio"
                    name="payday"
                    value={day}
                    checked={draft === day}
                    onChange={() => setDraft(day)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  {day}
                </label>
              ))}
            </fieldset>

            <div className="rounded-lg bg-muted/50 px-3 py-2.5" aria-live="polite">
              <p className="text-xs text-muted-foreground">Siklus berjalan {changed && "menjadi"}</p>
              <p className="text-sm font-semibold">{cycleLabel(runningCycle(draft))}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Anggaran dan riwayat siklus lama ikut dihitung ulang. Gajian tanggal 29–31? Pilih 28.
            </p>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="max-md:h-10"
                disabled={mutation.isPending}
                onClick={() => setOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" className="max-md:h-10" disabled={!changed || mutation.isPending}>
                {mutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
