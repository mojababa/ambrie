import {
  deviceDarkQuery,
  isDarkTheme,
  themeStorageKey,
  toThemePreference,
  type ThemePreference,
} from "@/lib/theme";

// In the browser only. The inline script in the root layout puts the theme
// in place before first paint (src/lib/theme.ts); this keeps it there.

/** The choice made on this page when storage refused to keep it. */
let unsaved: ThemePreference | undefined;
const listeners = new Set<() => void>();

/** The theme preference chosen on this device. */
export function storedThemePreference(): ThemePreference {
  if (unsaved) return unsaved;
  try {
    return toThemePreference(localStorage.getItem(themeStorageKey));
  } catch {
    return "system";
  }
}

/** Puts <html> in the theme the stored preference and the device call for. */
export function applyThemePreference() {
  document.documentElement.classList.toggle(
    "dark",
    isDarkTheme(storedThemePreference(), matchMedia(deviceDarkQuery).matches),
  );
}

/** Saves the preference on this device and applies it at once. */
export function chooseThemePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(themeStorageKey, preference);
    unsaved = undefined;
  } catch {
    // Blocked or full: it still holds on this page.
    unsaved = preference;
  }
  applyThemePreference();
  for (const listener of listeners) listener();
}

/**
 * Calls `listener` when the preference changes, here or in another tab.
 * Returns the unsubscribe.
 */
export function subscribeToThemePreference(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === themeStorageKey || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
