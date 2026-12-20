// Number formats for the Beranda. All use a real minus sign (−), not a hyphen.

export const MINUS = "−";

/** 6841312 → "6.841.312" */
export function formatNumber(n: number): string {
  return Math.round(Math.abs(n)).toLocaleString("id-ID");
}

/** 6841312 → "Rp 6.841.312", -280116 → "−Rp 280.116" */
export function formatRupiah(n: number): string {
  return `${n < 0 ? MINUS : ""}Rp ${formatNumber(n)}`;
}

/** Compact form for tight spaces: 123000 → "123rb", 1550000 → "1,55jt" */
export function formatShort(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? MINUS : "";
  if (abs >= 1_000_000) {
    const jt = (abs / 1_000_000).toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
    return `${sign}${jt}jt`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

/** Signed millions with one decimal, for chart labels: 1940000 → "+1,9", -280116 → "−0,3" */
export function formatSignedMillions(n: number): string {
  const value = (Math.abs(n) / 1_000_000).toFixed(1).replace(".", ",");
  return `${n < 0 ? MINUS : "+"}${value}`;
}
