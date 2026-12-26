/** A choice kept on this device, in localStorage. In the browser only. */
export type DevicePreference<T extends string> = {
  /** What is chosen now. */
  stored: () => T;
  /** Saves a choice and tells those who subscribed. */
  choose: (value: T) => void;
  /**
   * Calls `listener` when the choice changes, here or in another tab.
   * Returns the unsubscribe.
   */
  subscribe: (listener: () => void) => () => void;
};

export function devicePreference<T extends string>(
  storageKey: string,
  /** Reads what is stored, if anything: it may be missing or unknown. */
  parse: (stored: string | null) => T,
): DevicePreference<T> {
  /** The choice made on this page when storage refused to keep it. */
  let unsaved: T | undefined;
  const listeners = new Set<() => void>();

  return {
    stored() {
      if (unsaved !== undefined) return unsaved;
      try {
        return parse(localStorage.getItem(storageKey));
      } catch {
        return parse(null);
      }
    },
    choose(value) {
      try {
        localStorage.setItem(storageKey, value);
        unsaved = undefined;
      } catch {
        // Blocked or full: it still holds on this page.
        unsaved = value;
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === storageKey || event.key === null) listener();
      };
      listeners.add(listener);
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}
