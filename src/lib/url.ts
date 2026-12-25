/**
 * Changes search params of the current page in place: no new history entry, so the back button
 * leaves the page, and no server round trip. Next.js keeps useSearchParams in sync with it.
 * null removes a param.
 */
export function replaceSearchParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const query = params.size > 0 ? `?${params}` : "";
  window.history.replaceState(null, "", `${window.location.pathname}${query}`);
}
