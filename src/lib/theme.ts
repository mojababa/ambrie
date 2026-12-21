/**
 * The theme a maker picks, kept on each device rather than on the account:
 * Device setting (`system`) follows the device's light or dark scheme.
 */
export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themePreferences)[number];

/** `value` when it is a theme preference, else Device setting. */
export function toThemePreference(value: unknown): ThemePreference {
  return (themePreferences as readonly unknown[]).includes(value)
    ? (value as ThemePreference)
    : "system";
}

/** Whether a preference puts the page in the dark theme on this device. */
export function isDarkTheme(
  preference: ThemePreference,
  deviceIsDark: boolean,
): boolean {
  return preference === "dark" || (preference === "system" && deviceIsDark);
}

/** Where this device keeps the theme preference, in localStorage. */
export const themeStorageKey = "theme";

/** The media query that matches a device in its dark scheme. */
export const deviceDarkQuery = "(prefers-color-scheme: dark)";

/**
 * Runs in <head> before first paint: puts <html> in the dark theme when Dark
 * is stored, or when the device is dark and Light isn't. Storage can be
 * blocked (some private modes): then it follows the device. The page then
 * keeps it up to date (src/components/theme/theme-preference.ts). It is
 * `isDarkTheme` written out, as the script can't import it.
 */
export const themeScript = `(function(){var p;try{p=localStorage.getItem(${JSON.stringify(themeStorageKey)})}catch(e){}document.documentElement.classList.toggle("dark",p==="dark"||(p!=="light"&&matchMedia(${JSON.stringify(deviceDarkQuery)}).matches))})()`;
