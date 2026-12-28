// State kept in this browser's localStorage and shared by every component and tab that reads it. When storage
// is blocked or full, the value still works for the life of the page.
export interface LocalStore<T> {
  get: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
}

/** `parse` turns stored JSON, which can be missing, corrupt or written by another version, into a valid value. */
export const createLocalStore = <T>(key: string, parse: (stored: unknown) => T): LocalStore<T> => {
  const listeners = new Set<() => void>();
  let cache: { value: T; raw: string | null } | undefined;
  let memoryOnly = false;

  const readRaw = () => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  // The value stays the same object while storage holds the same text.
  const refresh = () => {
    const raw = readRaw();
    if (cache?.raw === raw) return cache;
    let stored: unknown = null;
    try {
      stored = JSON.parse(raw ?? 'null');
    } catch {
      // Corrupt; parse() turns null into the empty value.
    }
    cache = { value: parse(stored), raw };
    return cache;
  };
  const notify = () => {
    for (const listener of listeners) listener();
  };
  // All readers share one storage listener. A null key means another tab cleared storage.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    memoryOnly = false;
    refresh();
    notify();
  };

  return {
    // Only a subscriber hears about another tab's changes, so without one storage is asked every time.
    get: () => (cache && (memoryOnly || listeners.size > 0) ? cache : refresh()).value,
    set: (value) => {
      const raw = JSON.stringify(value);
      cache = { value, raw };
      try {
        window.localStorage.setItem(key, raw);
        memoryOnly = false;
      } catch {
        memoryOnly = true;
      }
      notify();
    },
    subscribe: (listener) => {
      if (listeners.size === 0) {
        window.addEventListener('storage', onStorage);
        if (!memoryOnly) refresh();
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener('storage', onStorage);
      };
    },
  };
};
