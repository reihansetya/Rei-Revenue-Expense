// Unsaved add-form input, kept when a sheet closes with an amount filled in, so closing by
// accident (backdrop tap, swipe) loses nothing and needs no "discard?" dialog.
// sessionStorage: survives navigation and reloads in this tab, gone when the tab closes.
export function sessionDraft<T>(key: string, isUsable: (draft: T) => boolean) {
  return {
    read(): T | null {
      try {
        const draft = JSON.parse(sessionStorage.getItem(key) || "null") as T | null;
        return draft && isUsable(draft) ? draft : null;
      } catch {
        return null;
      }
    },
    save(draft: T) {
      try {
        sessionStorage.setItem(key, JSON.stringify(draft));
      } catch {
        // ignore: storage unavailable
      }
    },
    clear() {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // ignore: storage unavailable
      }
    },
  };
}
