"use client";

import { useLayoutEffect } from "react";

import { deviceDarkQuery } from "@/lib/theme";

import {
  applyThemePreference,
  subscribeToThemePreference,
} from "./theme-preference";

/**
 * Keeps <html> in the right theme after first paint: when the device
 * switches scheme, or the preference changes in another tab. Renders
 * nothing; it lives once, in the root layout.
 */
export function ThemeWatcher() {
  useLayoutEffect(() => {
    // In development React's remount resets <html>'s class, dropping what
    // the inline script set. In production this changes nothing.
    applyThemePreference();
    const device = matchMedia(deviceDarkQuery);
    device.addEventListener("change", applyThemePreference);
    const unsubscribe = subscribeToThemePreference(applyThemePreference);
    return () => {
      device.removeEventListener("change", applyThemePreference);
      unsubscribe();
    };
  }, []);
  return null;
}
