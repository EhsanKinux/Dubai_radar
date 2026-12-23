"use client";

import { Heart } from "lucide-react";

import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { GlassPlate } from "@/shared/ui/glass";

import { useIsSaved } from "../hooks/use-saved";
import { toggleSavedItem } from "../lib/commands";
import type { SavedItem } from "../types";

const copy = messages.saved;

type SaveButtonProps = {
  item: SavedItem;
  className?: string;
  /**
   * `photo`: night glass with the fixed brand colours, for on top of photos
   * (ADR-015). `plain`: a bare heart, for cards and rows.
   */
  look?: "photo" | "plain";
  /** Instead of just saving or removing. */
  onPress?: () => void;
};

/**
 * The heart on a building or a home. The glass plate is beside the button,
 * not in it (a <button> may not hold a <div>), so the wrapper carries the
 * position and the press.
 */
export function SaveButton({ item, className, look = "plain", onPress }: SaveButtonProps) {
  const isSaved = useIsSaved(item);
  const onPhoto = look === "photo";
  return (
    <div
      className={cn(
        "relative isolate size-11 shrink-0 rounded-full transition-transform duration-150 has-[:active]:scale-90",
        className,
      )}
    >
      {onPhoto ? <GlassPlate material="photo" /> : null}
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={copy.save(item.name)}
        onClick={onPress ?? (() => void toggleSavedItem(item))}
        className={cn(
          "grid size-11 place-items-center rounded-full",
          onPhoto
            ? "text-brand-ivory text-on-photo"
            : "text-muted-foreground transition-colors duration-150 hover:bg-raised hover:text-foreground",
        )}
      >
        <Heart
          aria-hidden="true"
          className={cn("size-5", isSaved && (onPhoto ? "fill-brand-sand text-brand-sand" : "fill-primary text-primary"))}
        />
      </button>
    </div>
  );
}

/** The same, with a word beside the heart, among a page's other buttons. */
export function SaveTextButton({ item }: { item: SavedItem }) {
  const isSaved = useIsSaved(item);
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      aria-pressed={isSaved}
      aria-label={copy.save(item.name)}
      onClick={() => void toggleSavedItem(item)}
    >
      <Heart className={cn(isSaved && "fill-primary text-primary")} />
      {isSaved ? copy.saved : copy.saveShort}
    </Button>
  );
}
