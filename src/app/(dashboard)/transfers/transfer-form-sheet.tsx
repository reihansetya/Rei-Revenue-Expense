"use client";

import { useImperativeHandle, useRef, useState } from "react";
import { ArrowRight, ArrowUpDown, ChevronRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { NumericFormat } from "react-number-format";
import { toast } from "sonner";
import {
  AmountField,
  DateField,
  EntryDrawer,
  NoteField,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SidePanel,
  type QuickAmount,
} from "@/components/entry-form/fields";
import { FieldLabel } from "@/components/entry-form/form-ui";
import { WalletList, type WalletSection } from "@/components/entry-form/wallet-list";
import { WalletTile } from "@/components/entry-form/wallet-tile";
import { Nominal } from "@/components/ui/formatted-currency";
import { Kbd } from "@/components/ui/kbd";
import { useIsDesktop } from "@/hooks/use-media-query";
import { formatRupiah } from "@/lib/format";
import { GOLD_BRANDS } from "@/lib/gold";
import { sessionDraft } from "@/lib/session-draft";
import {
  ROUTE_CHIP_COUNT,
  availableRoutes,
  defaultTransferRoute,
  groupTransferWallets,
  type TransferHistory,
  type TransferRoute,
} from "@/lib/transfer-routes";
import { cn, getTransferType, todayWIB } from "@/lib/utils";
import { entryDateLabel, type LastUsedMap } from "@/lib/wallet-order";
import { useCreateTransfer, useTransferHistory } from "@/queries/transfers";
import type { Account } from "@/types";

export interface TransferFormSheetProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  // "Lanjutkan" on the "Draft disimpan" toast: reopen the form
  onResumeDraft?: () => void;
}

interface FormBodyHandle {
  // false: the close was used to leave a wallet list instead
  requestClose: (reason: string) => boolean;
}

// Its own sheet (not a mode of "Catat transaksi"): a transfer moves money between two of the
// user's wallets and is never income or spending. Same shell as the transaction form.
export function TransferFormSheet({ open, onClose, accounts, onResumeDraft }: TransferFormSheetProps) {
  const isDesktop = useIsDesktop();
  const bodyRef = useRef<FormBodyHandle>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  function handleCloseRequest(reason: string) {
    if (bodyRef.current && !bodyRef.current.requestClose(reason)) return;
    onClose();
  }

  return (
    <EntryDrawer
      open={open}
      isDesktop={isDesktop}
      initialFocus={amountRef}
      onCloseRequest={handleCloseRequest}
    >
      <FormBody
        ref={bodyRef}
        amountRef={amountRef}
        isDesktop={isDesktop}
        onClose={onClose}
        accounts={accounts}
        onResumeDraft={onResumeDraft}
      />
    </EntryDrawer>
  );
}

// ─── Draft ───────────────────────────────────────────────────────────────────

interface TransferDraft {
  amount: number;
  fromId: string;
  toId: string;
  // As typed, comma decimal ("0,5"): the server's parseGrams reads that format
  goldGrams: string;
  date: string;
  description: string;
}

const draftStore = sessionDraft<TransferDraft>("transfer-form:draft", (d) => d.amount > 0);

// ─── Form body ───────────────────────────────────────────────────────────────

// Transfers are usually bigger than a coffee: larger steps than the transaction form
const QUICK_STEPS: QuickAmount[] = [
  { label: "+50rb", aria: "Tambah 50 ribu", apply: (n) => n + 50_000 },
  { label: "+100rb", aria: "Tambah 100 ribu", apply: (n) => n + 100_000 },
  { label: "+500rb", aria: "Tambah 500 ribu", apply: (n) => n + 500_000 },
  { label: "000", aria: "Kali seribu (tambah tiga nol)", apply: (n) => n * 1_000 },
];

type Side = "from" | "to";
type View = "form" | Side;

function FormBody({
  ref,
  amountRef,
  isDesktop,
  onClose,
  accounts,
  onResumeDraft,
}: Omit<TransferFormSheetProps, "open"> & {
  ref: React.Ref<FormBodyHandle>;
  amountRef: React.RefObject<HTMLInputElement | null>;
  isDesktop: boolean;
}) {
  const mutation = useCreateTransfer();

  const [initial] = useState(() => draftStore.read());
  const [amount, setAmount] = useState(initial?.amount ?? 0);
  const [fromId, setFromId] = useState(initial?.fromId ?? "");
  const [toId, setToId] = useState(initial?.toId ?? "");
  // Wallets chosen by hand or restored from a draft: the default route never replaces them
  const [touched, setTouched] = useState(!!initial);
  const [goldGrams, setGoldGrams] = useState(initial?.goldGrams ?? "");
  const [date, setDate] = useState(initial?.date ?? todayWIB());
  const [description, setDescription] = useState(initial?.description ?? "");
  const [view, setView] = useState<View>("form");

  // Saved: closing must not keep a draft
  const savedRef = useRef(false);
  // Blocks a second submit fired before React re-renders with isPending
  const submittingRef = useRef(false);
  const fromCardRef = useRef<HTMLButtonElement>(null);
  const toCardRef = useRef<HTMLButtonElement>(null);

  // Routes and wallet order are read once per opening and then frozen, so "Simpan & transfer
  // lagi" doesn't reshuffle them. undefined = still loading.
  const historyQuery = useTransferHistory();
  const [snapshot, setSnapshot] = useState<TransferHistory | null | undefined>(undefined);
  if (snapshot === undefined && !historyQuery.isPending) {
    const history = historyQuery.data ?? null;
    setSnapshot(history);
    if (!touched) {
      const route = defaultTransferRoute(accounts, history?.routes ?? []);
      setFromId(route.fromId);
      setToId(route.toId);
    }
  }

  const from = accounts.find((a) => a.id === fromId);
  const to = toId !== fromId ? accounts.find((a) => a.id === toId) : undefined;
  const routes = availableRoutes(snapshot?.routes ?? [], accounts).slice(0, ROUTE_CHIP_COUNT);

  const balance = from ? Number(from.balance) : 0;
  const remaining = balance - amount;
  // Blocked here as on the server ("Saldo dompet X tidak mencukupi")
  const insufficient = !!from && amount > 0 && remaining < 0;
  const kind = from && to ? getTransferType(from.type, to.type) : "regular";
  const goldAccount = from?.gold_brand ? from : to?.gold_brand ? to : null;
  const isSaving = mutation.isPending;
  const today = todayWIB();

  useImperativeHandle(ref, () => ({
    requestClose(reason) {
      // Backdrop, swipe and Esc first leave a wallet list; × closes everything
      if (view !== "form" && reason !== "close-press") {
        setView("form");
        return false;
      }
      if (!savedRef.current) {
        if (amount > 0) {
          draftStore.save({
            amount,
            fromId: touched ? fromId : "",
            toId: touched ? toId : "",
            goldGrams,
            date,
            description,
          });
          toast("Draft disimpan", {
            duration: 5000,
            action: onResumeDraft ? { label: "Lanjutkan", onClick: onResumeDraft } : undefined,
          });
        } else {
          draftStore.clear();
        }
      }
      return true;
    },
  }));

  function closePanel(focusSide?: Side) {
    setView("form");
    // Back on the form: focus where the list was opened from
    const card = (focusSide ?? view) === "to" ? toCardRef : fromCardRef;
    if (isDesktop) requestAnimationFrame(() => card.current?.focus());
  }

  function pickFrom(id: string) {
    // Picking the current destination as the source swaps the two
    if (id === toId) setToId(fromId);
    setFromId(id);
    setTouched(true);
    // No destination yet: go straight on to it
    if (!toId) setView("to");
    else closePanel("from");
  }

  function pickTo(id: string) {
    setToId(id);
    setTouched(true);
    closePanel("to");
  }

  function pickRoute(route: TransferRoute) {
    setFromId(route.fromId);
    setToId(route.toId);
    setTouched(true);
  }

  function swap() {
    setFromId(toId);
    setToId(fromId);
    setTouched(true);
  }

  function submit(addAnother: boolean) {
    if (submittingRef.current || isSaving) return;
    if (!(amount > 0)) {
      toast.error("Isi jumlah dulu");
      amountRef.current?.focus();
      return;
    }
    if (!from || !to) {
      toast.error(`Pilih dompet ${from ? "tujuan" : "asal"} dulu`);
      setView(from ? "to" : "from");
      return;
    }
    if (insufficient) {
      toast.error(`Saldo ${from.name} tidak mencukupi`);
      return;
    }

    const formData = new FormData();
    formData.set("from_account_id", from.id);
    formData.set("to_account_id", to.id);
    formData.set("amount", String(amount));
    formData.set("date", date);
    formData.set("description", description.trim());
    if (goldAccount) formData.set("gold_grams", goldGrams);

    submittingRef.current = true;
    // Success/error toasts and cache invalidation are handled by the mutation hook
    mutation.mutate(formData, {
      onSuccess: () => {
        draftStore.clear();
        if (addAnother) {
          // Keep the route and date; clear amount, grams and note
          setAmount(0);
          setGoldGrams("");
          setDescription("");
          amountRef.current?.focus();
        } else {
          savedRef.current = true;
          onClose();
        }
      },
      onSettled: () => {
        submittingRef.current = false;
      },
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (view !== "form") return;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit(false);
      return;
    }
    // Alt+1..3 picks a recent route (e.code: Option+digit types a symbol on a Mac)
    const digit = /^Digit([1-3])$/.exec(e.code);
    if (e.altKey && digit) {
      const route = routes[Number(digit[1]) - 1];
      if (route) {
        e.preventDefault();
        pickRoute(route);
      }
    }
  }

  // ─── Pieces ────────────────────────────────────────────────────────────────

  const byId = (id: string) => accounts.find((a) => a.id === id)!;

  const routeField = routes.length > 0 && (
    <div>
      <FieldLabel id="routes-label" right={isDesktop && <Kbd>Alt 1–3</Kbd>}>
        Rute terakhir
      </FieldLabel>
      <div
        role="group"
        aria-labelledby="routes-label"
        className={cn(
          "flex gap-2",
          // Desktop wraps (no swipe there); phones scroll sideways
          isDesktop
            ? "flex-wrap"
            : "-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {routes.map((route, i) => {
          const a = byId(route.fromId);
          const b = byId(route.toId);
          const active = route.fromId === fromId && route.toId === to?.id;
          return (
            <button
              key={`${route.fromId}>${route.toId}`}
              type="button"
              aria-pressed={active}
              aria-label={`Rute ${a.name} ke ${b.name}`}
              aria-keyshortcuts={isDesktop ? `Alt+${i + 1}` : undefined}
              onClick={() => pickRoute(route)}
              className={cn(
                "flex h-11 max-w-60 shrink-0 items-center gap-1.5 rounded-xl border-[1.5px] px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10",
                active
                  ? "border-sky-500 bg-sky-500/12 font-semibold"
                  : "border-border bg-muted/50 font-medium text-foreground/85 hover:bg-muted",
              )}
            >
              <WalletTile account={a} className="size-5.5 shrink-0 rounded-md text-[8px]" />
              <span className="min-w-0 truncate">{a.name}</span>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <WalletTile account={b} className="size-5.5 shrink-0 rounded-md text-[8px]" />
              <span className="min-w-0 truncate">{b.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const amountField = (
    <AmountField
      inputRef={amountRef}
      value={amount}
      onChange={setAmount}
      accent="sky"
      invalid={insufficient}
      quickAmounts={[
        ...QUICK_STEPS,
        {
          label: "Semua saldo",
          aria: from ? `Semua saldo ${from.name}` : "Semua saldo",
          // Whole rupiah: never more than the wallet holds
          apply: () => Math.max(Math.floor(balance), 0),
          disabled: !from || balance < 1,
          className: "flex-[1.7]",
        },
      ]}
    />
  );

  function walletCard(side: Side) {
    const account = side === "from" ? from : to;
    const label = side === "from" ? "Dari" : "Ke";
    const role = side === "from" ? "asal" : "tujuan";
    return (
      <button
        ref={side === "from" ? fromCardRef : toCardRef}
        type="button"
        onClick={() => setView(side)}
        aria-label={account ? `Dompet ${role}: ${account.name}, ganti` : `Pilih dompet ${role}`}
        className={cn(
          "flex min-h-16 w-full min-w-0 items-center gap-3 rounded-2xl border-[1.5px] px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !account
            ? "border-dashed border-muted-foreground/40 hover:bg-muted"
            : side === "from" && insufficient
              ? "border-rose-500/60 bg-rose-500/8"
              : "border-border bg-muted/50 hover:bg-muted",
        )}
      >
        {account ? (
          <WalletTile account={account} className="size-9 shrink-0 rounded-[10px] text-xs" />
        ) : (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-dashed border-muted-foreground/40 text-muted-foreground">
            <Plus className="size-4" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-[0.5px] text-muted-foreground uppercase">
            {label}
          </span>
          <span
            className={cn(
              "block truncate text-sm font-semibold",
              !account && "font-medium text-muted-foreground",
            )}
          >
            {account ? account.name : `Pilih dompet ${role}`}
          </span>
        </span>
        {account && (
          <span className="shrink-0 text-right">
            <Nominal value={Number(account.balance)} className="block text-[13px] font-bold" />
            {amount > 0 &&
              (side === "from" ? (
                <span
                  className={cn(
                    "block text-[11px]",
                    insufficient ? "font-semibold text-rose-500" : "text-muted-foreground",
                  )}
                >
                  {insufficient ? "kurang " : "sisa "}
                  <Nominal value={Math.abs(remaining)} />
                </span>
              ) : (
                <span className="block text-[11px] text-muted-foreground">
                  jadi <Nominal value={Number(account.balance) + amount} />
                </span>
              ))}
          </span>
        )}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    );
  }

  const walletField = (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="flex min-w-0 flex-col gap-2">
          {walletCard("from")}
          {walletCard("to")}
        </div>
        <button
          type="button"
          onClick={swap}
          disabled={!fromId && !toId}
          aria-label="Tukar dompet asal dan tujuan"
          className="flex size-11 items-center justify-center rounded-full border bg-muted/50 text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
        >
          <ArrowUpDown className="size-4.5" aria-hidden />
        </button>
      </div>
      {kind !== "regular" && (
        <p
          className={cn(
            "mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
            kind === "investment"
              ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
          )}
        >
          {kind === "investment" ? (
            <TrendingUp className="size-4 shrink-0" aria-hidden />
          ) : (
            <TrendingDown className="size-4 shrink-0" aria-hidden />
          )}
          <span>
            <span className="font-semibold">
              {kind === "investment" ? "Pembelian investasi" : "Pencairan investasi"}
            </span>{" "}
            · bukan {kind === "investment" ? "pengeluaran" : "pemasukan"}
          </span>
        </p>
      )}
    </div>
  );

  const goldField = goldAccount?.gold_brand && (
    <div>
      <FieldLabel
        htmlFor="gold_grams"
        right={<span className="text-[11px] text-muted-foreground">opsional</span>}
      >
        Gram emas {GOLD_BRANDS[goldAccount.gold_brand].label}
      </FieldLabel>
      <div className="flex h-12 items-center gap-2 rounded-xl border bg-muted/50 px-3.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 md:h-10">
        <NumericFormat
          id="gold_grams"
          inputMode="decimal"
          autoComplete="off"
          decimalSeparator=","
          decimalScale={4}
          allowNegative={false}
          placeholder="Contoh: 0,5"
          value={goldGrams}
          onValueChange={({ formattedValue }) => setGoldGrams(formattedValue)}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground md:text-sm"
        />
        <span className="text-sm text-muted-foreground">gram</span>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        Kosongkan untuk estimasi otomatis dari harga emas terakhir.
      </p>
    </div>
  );

  const dateField = <DateField value={date} onChange={setDate} isDesktop={isDesktop} />;
  const noteField = (
    <NoteField
      value={description}
      onChange={setDescription}
      placeholder={isDesktop ? "Top up GoPay" : "Contoh: top up GoPay"}
    />
  );

  const summary = (
    <p aria-live="polite" className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      {from && <WalletTile account={from} className="size-5 shrink-0 rounded-md text-[8px]" />}
      <span className="min-w-0">
        {!(amount > 0) ? (
          "Isi jumlah dulu"
        ) : !from ? (
          "Pilih dompet asal"
        ) : !to ? (
          "Pilih dompet tujuan"
        ) : insufficient ? (
          <span className="font-semibold text-rose-500">Saldo {from.name} tidak cukup</span>
        ) : (
          <>
            <span className="font-bold text-sky-500">{formatRupiah(amount)}</span> · {from.name} →{" "}
            {to.name} · {entryDateLabel(date, today)}
          </>
        )}
      </span>
    </p>
  );

  // ─── Wallet lists ──────────────────────────────────────────────────────────

  function walletList(side: Side, variant: "sheet" | "palette") {
    const lastUsed: LastUsedMap | null = snapshot?.lastUsed[side] ?? null;
    // Ke never offers the Dari wallet; Dari offers everything (picking Ke swaps the two)
    const groups = groupTransferWallets(accounts, lastUsed, side === "to" ? fromId : undefined);
    const sections: WalletSection[] = [
      { key: "recent", title: "Terakhir dipakai", items: groups.recent },
      {
        key: "others",
        title: groups.recent.length > 0 ? "Lainnya" : "Semua dompet",
        items: groups.others,
      },
      { key: "allocated", title: "🔒 Teralokasi", items: groups.allocated },
    ];
    const other = side === "from" ? to : from;
    return (
      <WalletList
        // Its own search and folding per side
        key={side}
        variant={variant}
        title={side === "from" ? "Pilih dompet asal" : "Pilih dompet tujuan"}
        subtitle={other ? `${side === "from" ? "ke" : "dari"} ${other.name}` : undefined}
        sections={sections}
        lastUsed={lastUsed}
        // Only the source has to hold the money
        dimLowBalance={side === "from"}
        selectedId={(side === "from" ? from?.id : to?.id) ?? ""}
        onPick={side === "from" ? pickFrom : pickTo}
        onBack={() => closePanel()}
      />
    );
  }

  // ─── Layout ────────────────────────────────────────────────────────────────

  if (!isDesktop && view !== "form") {
    return (
      <SheetPanel title={view === "from" ? "Pilih dompet asal" : "Pilih dompet tujuan"}>
        {walletList(view, "sheet")}
      </SheetPanel>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      onKeyDown={handleKeyDown}
      className={cn("flex min-h-0 flex-col", isDesktop ? "h-full" : "max-h-[77vh]")}
    >
      <SheetHeader
        title="Transfer"
        isDesktop={isDesktop}
        hints={
          <>
            <Kbd>Esc</Kbd> tutup · <Kbd>Ctrl ↵</Kbd> simpan
          </>
        }
      />

      <SheetBody isDesktop={isDesktop}>
        {routeField}
        {amountField}
        {walletField}
        {goldField}
        {isDesktop ? (
          <div className="grid grid-cols-2 gap-4">
            {dateField}
            {noteField}
          </div>
        ) : (
          <>
            {dateField}
            {noteField}
          </>
        )}
      </SheetBody>

      <SheetFooter
        isDesktop={isDesktop}
        summary={summary}
        isSaving={isSaving}
        disabled={insufficient}
        secondaryLabel={
          <>
            <span className="max-[389px]:hidden">Simpan & transfer lagi</span>
            {/* Narrow phones: the full label would wrap onto two lines */}
            <span className="min-[390px]:hidden">Simpan & lagi</span>
          </>
        }
        onSecondary={() => submit(true)}
      />

      {isDesktop && view !== "form" && (
        <SidePanel label={view === "from" ? "Pilih dompet asal" : "Pilih dompet tujuan"} height={552}>
          {walletList(view, "palette")}
        </SidePanel>
      )}
    </form>
  );
}
