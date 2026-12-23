import type { FilterState } from "@/app/(dashboard)/transactions/filter-bar";
import type { CategoryType } from "@/types";

// The phone filter panel works with one choice per section; the list query and the desktop
// filter bar work with FilterState. Pure conversions between the two, plus the active chips.

/** "all" = every transaction of that type, including those without a category */
export type SectionSelection = "all" | string[];

export interface FilterSelection {
  expense: SectionSelection;
  income: SectionSelection;
  accounts: SectionSelection;
}

export const EMPTY_SELECTION: FilterSelection = { expense: [], income: [], accounts: [] };

type CategoryLike = { id: string; name: string; type: CategoryType };

export function toSelection(filters: FilterState, categories: CategoryLike[]): FilterSelection {
  const income = new Set(categories.filter((c) => c.type === "income").map((c) => c.id));
  const selection: FilterSelection = {
    expense: filters.categoryIds.filter((id) => !income.has(id)),
    income: filters.categoryIds.filter((id) => income.has(id)),
    accounts: filters.accountIds,
  };
  // A type without categories is the whole type (the desktop "Tipe" filter)
  const whole = filters.wholeType ?? (filters.categoryIds.length === 0 ? filters.type : undefined);
  if (whole === "expense" || whole === "income") selection[whole] = "all";
  return selection;
}

/** The filters with the panel's choices applied; search and period are kept. */
export function applySelection(filters: FilterState, selection: FilterSelection): FilterState {
  const { expense, income, accounts } = selection;
  const next: FilterState = {
    ...filters,
    type: "all",
    wholeType: undefined,
    categoryIds: [],
    // Every wallet is no limit at all, so transactions without a wallet stay in
    accountIds: accounts === "all" ? [] : accounts,
  };

  // Both types in full is everything
  if (expense === "all" && income === "all") return next;

  if (expense === "all" || income === "all") {
    const whole: CategoryType = expense === "all" ? "expense" : "income";
    const rest = (whole === "expense" ? income : expense) as string[];
    if (rest.length === 0) return { ...next, type: whole };
    return { ...next, wholeType: whole, categoryIds: rest };
  }

  return { ...next, categoryIds: [...expense, ...income] };
}

/** Tapping one item: from "all" it leaves the others selected */
export function toggleItem(
  selection: SectionSelection,
  id: string,
  allIds: string[],
): SectionSelection {
  if (selection === "all") return allIds.filter((other) => other !== id);
  return selection.includes(id) ? selection.filter((other) => other !== id) : [...selection, id];
}

export interface FilterChip {
  key: string;
  section: keyof FilterSelection;
  /** null: the chip stands for the whole type */
  id: string | null;
  label: string;
}

/** One chip per active choice: categories (expense, income), then wallets. */
export function filterChips(
  filters: FilterState,
  categories: CategoryLike[],
  accounts: { id: string; name: string }[],
): FilterChip[] {
  const selection = toSelection(filters, categories);
  const chips: FilterChip[] = [];

  for (const section of ["expense", "income", "accounts"] as const) {
    const chosen = selection[section];
    if (chosen === "all") {
      const label = section === "income" ? "Semua pemasukan" : "Semua pengeluaran";
      chips.push({ key: section, section, id: null, label });
      continue;
    }
    const names = section === "accounts" ? accounts : categories;
    for (const id of chosen) {
      const label =
        names.find((item) => item.id === id)?.name ??
        (section === "accounts" ? "Dompet terhapus" : "Kategori terhapus");
      chips.push({ key: `${section}:${id}`, section, id, label });
    }
  }
  return chips;
}

export function removeChip(
  filters: FilterState,
  chip: FilterChip,
  categories: CategoryLike[],
): FilterState {
  const selection = toSelection(filters, categories);
  const chosen = selection[chip.section];
  return applySelection(filters, {
    ...selection,
    [chip.section]: chosen === "all" ? [] : chosen.filter((id) => id !== chip.id),
  });
}
