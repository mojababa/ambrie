import { devicePreference } from "@/lib/device-preference";
import {
  deviceDarkQuery,
  isDarkTheme,
  themeStorageKey,
  toThemePreference,
  type ThemePreference,
} from "@/lib/theme";

// In the browser only. The inline script in the root layout puts the theme
// in place before first paint (src/lib/theme.ts); this keeps it there.

const preference = devicePreference(themeStorageKey, toThemePreference);

/** The theme preference chosen on this device. */
export const storedThemePreference = preference.stored;

/** Calls a listener when the preference changes, here or in another tab. */
export const subscribeToThemePreference = preference.subscribe;

/** Puts <html> in the theme the stored preference and the device call for. */
export function applyThemePreference() {
  document.documentElement.classList.toggle(
    "dark",
    isDarkTheme(storedThemePreference(), matchMedia(deviceDarkQuery).matches),
  );
}

/** Saves the preference on this device and applies it at once. */
export function chooseThemePreference(chosen: ThemePreference) {
  preference.choose(chosen);
  applyThemePreference();
}
