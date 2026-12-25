export type DataResource =
  | "accounts"
  | "asset-history"
  | "bills"
  | "categories"
  | "category-usage"
  | "favorites"
  | "account-last-used"
  | "cycle-transactions"
  | "payday"
  | "dashboard";

/** Client side of GET /api/data/[resource], for React Query's queryFn. Throws on any failure. */
export async function fetchData<T>(
  resource: DataResource,
  params?: Record<string, string | undefined>,
): Promise<T> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) if (value) search.set(key, value);
  const query = search.size > 0 ? `?${search}` : "";

  const res = await fetch(`/api/data/${resource}${query}`);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Gagal memuat data");
  return body as T;
}
