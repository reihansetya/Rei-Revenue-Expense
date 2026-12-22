import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Card shell shared by every Beranda section
export function BerandaCard({
  children,
  className,
  ...props
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn("flex flex-col gap-3.5 rounded-[20px] border bg-card p-[18px] text-card-foreground", className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function BerandaCardHeader({
  title,
  aside,
  href,
  linkLabel,
}: {
  title: string;
  /** Text or node on the right (ignored when href is set) */
  aside?: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {href ? (
        <Link
          href={href}
          className="-my-3 -mr-2 flex min-h-11 items-center px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
        >
          {linkLabel} ›
        </Link>
      ) : (
        aside
      )}
    </div>
  );
}

/** Small square swatch used in legends */
export function Swatch({ className }: { className?: string }) {
  return <span aria-hidden className={cn("size-2 shrink-0 rounded-[2px]", className)} />;
}

/** In place of a section whose data could not be loaded, so it doesn't look like endless loading */
export function SectionError({ title }: { title: string }) {
  return (
    <BerandaCard>
      <BerandaCardHeader title={title} />
      <p className="text-sm text-muted-foreground">Gagal memuat data. Muat ulang halaman untuk mencoba lagi.</p>
    </BerandaCard>
  );
}
