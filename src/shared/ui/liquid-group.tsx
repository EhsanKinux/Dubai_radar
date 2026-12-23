"use client";

import { useRef } from "react";

import { useLiquidIndicator } from "@/shared/glassyui/lib/liquid-motion";
import { liquidSelectors } from "@/shared/lib/liquid";
import { cn } from "@/shared/lib/utils";

import { GlassPlate } from "./glass";

type LiquidGroupProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** `ul` for a list of options (chip rows); the droplet is then an `li`. */
  as?: "div" | "ul" | "nav";
  /** Draw a glass track under the options (segmented switches). */
  track?: boolean;
  /**
   * Let a finger pick the droplet up and drop it on another option, as in
   * Glassy UI's segmented control. Only for a row that does not scroll
   * sideways: the drag claims horizontal swipes.
   */
  draggable?: boolean;
  children: React.ReactNode;
};

/**
 * A row (or column) of options with one glass droplet under the selected one
 * (ADR-016). When the selection changes the droplet lifts, stretches toward
 * the new option and lands with a small bounce: Glassy UI's
 * `useLiquidIndicator`, the motion of its Tabs and Segmented Control. Reduced
 * motion jumps instead.
 *
 * Mark each option with `liquidItem(selected)` from `lib/liquid.ts`. The
 * selection itself stays with the caller (React state or the URL); the group
 * only draws it. Callers set the layout (`flex`, `inline-grid`, gaps,
 * padding); the library's tab-list defaults are reset here.
 */
export function LiquidGroup({
  as: Tag = "div",
  track = false,
  draggable = false,
  className,
  children,
  ...props
}: LiquidGroupProps) {
  const rootRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLElement>(null);

  useLiquidIndicator(rootRef, indicatorRef, { ...liquidSelectors, draggable });

  const Indicator = Tag === "ul" ? "li" : "span";

  return (
    <Tag
      // SAFETY: each tag in `as` is an HTMLElement; the union of their ref types is not.
      ref={rootRef as React.RefObject<HTMLDivElement & HTMLUListElement>}
      {...props}
      className={cn(
        // `lg-tabs-list` gives the droplet Glassy's glass (liquid.css). Its
        // own layout is reset, so the caller's classes decide it.
        "lg-tabs-list relative isolate w-auto max-w-none gap-0 p-0 text-[length:inherit] leading-[inherit]",
        draggable && "touch-pan-y select-none",
        className,
      )}
    >
      {track ? <GlassPlate material="track" /> : null}
      <Indicator
        // SAFETY: span and li are both HTMLElement, which is all the hook reads.
        ref={indicatorRef as React.RefObject<HTMLSpanElement & HTMLLIElement>}
        aria-hidden="true"
        className="lg-tabs-indicator"
      />
      {children}
    </Tag>
  );
}
