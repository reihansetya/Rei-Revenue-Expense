import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Red − for expense, green + for income: tells apart categories with the same name */
export function TypeBadge({ type, className }: { type: "expense" | "income"; className?: string }) {
  const Icon = type === "income" ? Plus : Minus;
  return (
    <span
      role="img"
      aria-label={type === "income" ? "Pemasukan" : "Pengeluaran"}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full",
        type === "income" ? "bg-flow-in/20 text-flow-in-fg" : "bg-flow-out/20 text-flow-out-fg",
        className,
      )}
    >
      <Icon className="size-3" strokeWidth={3.5} aria-hidden />
    </span>
  );
}
