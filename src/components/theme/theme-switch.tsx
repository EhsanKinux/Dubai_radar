"use client";

import { useSyncExternalStore } from "react";

import { LiquidGroup } from "@/components/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/components/ui/segmented";
import { messages } from "@/i18n";
import { liquidItem } from "@/lib/liquid";
import { getActiveTheme, setTheme, subscribeToTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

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
