import type { AccountType } from "@/types";

// Brand logos for accounts, matched on the account's name and type.
// Files live in /public/logos (downloaded once, served locally: no third-party
// request reveals which banks a user has). A missing file falls back to the
// account's normal icon, so a brand can be listed before its logo is added.
export interface BrandLogo {
  key: string;
  label: string;
  src: string;
  // Tile behind the logo: full-bleed square icons need none, a wordmark needs
  // its brand color and some padding
  background?: string;
  padded?: boolean;
}

interface BrandRule extends BrandLogo {
  pattern: RegExp;
  // Only these account types get the logo, so e.g. "Dana Darurat" (a savings
  // bucket at a bank) does not turn into the DANA e-wallet
  types: AccountType[];
}

const RULES: BrandRule[] = [
  {
    key: "bca",
    label: "BCA",
    pattern: /\bbca\b/i,
    types: ["bank", "investment"],
    // Wikimedia Commons "File:Bank_Central_Asia.svg" (blue wordmark), on a white tile
    src: "/logos/bca.svg",
    background: "#FFFFFF",
    padded: true,
  },
  {
    key: "jago",
    label: "Bank Jago",
    pattern: /\bjago\b/i,
    types: ["bank"],
    src: "/logos/jago.png",
  },
  {
    key: "krom",
    label: "Krom",
    pattern: /\bkrom\b/i,
    types: ["bank", "investment"],
    src: "/logos/krom.png",
  },
  {
    key: "shopeepay",
    label: "ShopeePay",
    pattern: /\bshopee\s?pay\b|\bshopee\b/i,
    types: ["ewallet"],
    src: "/logos/shopeepay.png",
    background: "#FFFFFF",
  },
  {
    key: "dana",
    label: "DANA",
    pattern: /\bdana\b/i,
    types: ["ewallet"],
    // Wikimedia Commons "File:Logo_dana_blue.svg" (public domain), on a white tile
    src: "/logos/dana.svg",
    background: "#FFFFFF",
    padded: true,
  },
  {
    key: "bibit",
    label: "Bibit",
    pattern: /\bbibit\b/i,
    types: ["investment"],
    // App Store icon of "Bibit - Reksadana & Obligasi"
    src: "/logos/bibit.png",
  },
  {
    key: "gopay",
    label: "GoPay",
    pattern: /\bgo[\s-]?pay\b/i,
    types: ["ewallet"],
    // Wikimedia Commons "File:Gopay_logo_(2019).svg", on a white tile
    src: "/logos/gopay.svg",
    background: "#FFFFFF",
    padded: true,
  },
  {
    key: "hartadinata",
    label: "Hartadinata",
    pattern: /\bhartadinata\b|\bhrta\b/i,
    types: ["investment"],
    // App Store icon of "HRTA Gold", black corners cropped off
    src: "/logos/hartadinata.png",
  },
  {
    key: "tring",
    label: "Tring! by Pegadaian",
    pattern: /\btring\b/i,
    types: ["investment"],
    // App Store icon of "Tring! by Pegadaian", cropped closer
    src: "/logos/tring.png",
  },
];

export function findBrandLogo(name: string, type: AccountType): BrandLogo | null {
  // "_" counts as a separator too, so "bca_mama" matches like "bca-mama"
  const words = name.replace(/_/g, " ");
  const rule = RULES.find((r) => r.types.includes(type) && r.pattern.test(words));
  if (!rule) return null;
  return {
    key: rule.key,
    label: rule.label,
    src: rule.src,
    background: rule.background,
    padded: rule.padded,
  };
}
