"use client";

import { Heart } from "lucide-react";

import { GlassPlate } from "@/components/ui/glass";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { useSavedProperties, useToggleSaved } from "../hooks/use-device-library";
import type { Property } from "../types";

/**
 * The heart on a home. Sits on top of photos, so it is night glass with the
 * fixed brand colours rather than theme tokens (ADR-015). The glass plate is
 * beside the button, not in it (a <button> may not hold a <div>), so the
 * wrapper carries the position and the press.
 */
export function SaveButton({ property, className }: { property: Property; className?: string }) {
  const { data: saved } = useSavedProperties();
  const toggleSaved = useToggleSaved();
  const isSaved = saved?.some((item) => item.id === property.id) ?? false;

  return (
    <div
      className={cn(
        "relative isolate size-11 rounded-full transition-transform duration-150 has-[:active]:scale-90",
        className,
      )}
    >
      <GlassPlate material="photo" />
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={messages.listings.save(property.title)}
        onClick={() => toggleSaved.mutate(property)}
        className="grid size-11 place-items-center rounded-full text-brand-ivory text-on-photo"
      >
        <Heart
          aria-hidden="true"
          className={cn("size-5", isSaved && "fill-brand-sand text-brand-sand")}
        />
      </button>
    </div>
  );
}
