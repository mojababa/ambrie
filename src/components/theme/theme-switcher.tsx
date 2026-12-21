"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { themePreferences, toThemePreference } from "@/lib/theme";

import {
  chooseThemePreference,
  storedThemePreference,
  subscribeToThemePreference,
} from "./theme-preference";

/**
 * Picks Device setting, Light or Dark. Saved on this device only, unlike the
 * language.
 */
export function ThemeSwitcher({
  className,
  "aria-describedby": describedBy,
}: {
  className?: string;
  "aria-describedby"?: string;
}) {
  const t = useTranslations("ThemeSwitcher");
  const preference = useSyncExternalStore(
    subscribeToThemePreference,
    storedThemePreference,
    // Pages are prerendered: they show Device setting until hydrated.
    () => "system",
  );

  return (
    <NativeSelect
      aria-label={t("label")}
      aria-describedby={describedBy}
      value={preference}
      className={className}
      onChange={(event) =>
        chooseThemePreference(toThemePreference(event.target.value))
      }
    >
      {themePreferences.map((option) => (
        <NativeSelectOption key={option} value={option}>
          {t(`options.${option}`)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
