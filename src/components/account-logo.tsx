"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { findBrandLogo } from "@/lib/brand-logos";
import type { AccountType } from "@/types";

// The account's brand logo (BCA, Jago, ...) when its name matches one, otherwise
// `fallback` (the usual colored icon tile). Also falls back if the logo file is missing.
export function AccountLogo({
  name,
  type,
  fallback,
  className,
}: {
  name: string;
  type: AccountType;
  fallback: React.ReactNode;
  // Size and shape of the tile, e.g. "h-10 w-10 rounded-lg"; should match the fallback
  className?: string;
}) {
  const logo = findBrandLogo(name, type);
  const [failed, setFailed] = useState(false);

  if (!logo || failed) return <>{fallback}</>;

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden",
        logo.padded && "p-1.5",
        className,
      )}
      style={logo.background ? { backgroundColor: logo.background } : undefined}
    >
      {/* Plain img: tiny local files need no optimizer, and eager so it shows at once */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo.src}
        alt={logo.label}
        loading="eager"
        decoding="async"
        className="h-full w-full object-contain"
        onError={() => setFailed(true)}
        // An error before hydration never reaches onError: check once mounted
        ref={(img) => {
          if (img && img.complete && img.naturalWidth === 0) setFailed(true);
        }}
      />
    </span>
  );
}
