"use client";

import { useSyncExternalStore } from "react";

import { messages } from "@/shared/i18n";
import { liquidItem } from "@/shared/lib/liquid";
import { getActiveTheme, setTheme, subscribeToTheme, type Theme } from "@/shared/lib/theme";
import { cn } from "@/shared/lib/utils";

import { LiquidGroup } from "./liquid-group";
import { segmentedItemVariants, segmentedListClass } from "./segmented";

const copy = messages.theme;

const themes: { value: Theme; label: string }[] = [
  { value: "dark", label: copy.dark },
  { value: "light", label: copy.light },
];

const getServerTheme = (): Theme => "dark";

/** Dark or light, as a labelled two-way switch for settings screens. */
export function ThemeSwitch({ className }: { className?: string }) {
  const active = useSyncExternalStore(subscribeToTheme, getActiveTheme, getServerTheme);

  return (
    <LiquidGroup
      role="group"
      aria-label={copy.label}
      track
      draggable
      className={cn(segmentedListClass, className)}
    >
      {themes.map((theme) => (
        <button
          key={theme.value}
          type="button"
          aria-pressed={theme.value === active}
          {...liquidItem(theme.value === active)}
          onClick={() => setTheme(theme.value)}
          className={segmentedItemVariants({ selected: theme.value === active })}
        >
          {theme.label}
        </button>
      ))}
    </LiquidGroup>
  );
}
