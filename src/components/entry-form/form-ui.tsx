import { cn } from "@/lib/utils";

/** Small uppercase group heading inside a list ("TERAKHIR DIPAKAI") */
export function SectionHeading({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "text-[11px] font-bold tracking-[0.6px] text-muted-foreground uppercase",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Field label row of the form: "JUMLAH" on the left, an optional hint or link on the right */
export function FieldLabel({
  htmlFor,
  id,
  right,
  children,
}: {
  htmlFor?: string;
  id?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  const Label = htmlFor ? "label" : "span";
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <Label
        id={id}
        htmlFor={htmlFor}
        className="text-xs font-semibold tracking-[0.5px] text-muted-foreground uppercase"
      >
        {children}
      </Label>
      {right}
    </div>
  );
}
