"use client";

import { GlassSurface, type SurfacePreset } from "@/shared/glassyui/glass-surface";
import { cn } from "@/shared/lib/utils";

export type GlassMaterial = "bar" | "control" | "track" | "sheet" | "overlay" | "photo";

/**
 * Glassy UI decides the physics (preset: blur cap, rim; lens: its Chromium
 * edge refraction); our tokens decide the tint (`glass-*` utilities in
 * globals.css). Bars, controls and tracks are clear glass; sheets and
 * overlays are denser so their text holds 4.5:1. See ADR-015 and ADR-016.
 */
const materials: Record<GlassMaterial, { preset: SurfacePreset; lens: boolean; tint: string }> = {
  // The tab bar: Glassy's dock shelf, with the slate well of its light switches
  // so the white droplet shows on it. No lens: on a surface this size it would
  // refilter on every scroll frame.
  bar: { preset: "standard", lens: false, tint: "glass-track" },
  // Small controls floating on the map.
  control: { preset: "control", lens: true, tint: "glass-chrome" },
  // The well a liquid droplet slides along (segmented switches).
  track: { preset: "control", lens: true, tint: "glass-track" },
  // Bottom sheets and dialogs: Glassy's slab.
  sheet: { preset: "standard", lens: false, tint: "glass-sheet" },
  // Toasts and banners: Glassy's overlay surface.
  overlay: { preset: "standard", lens: false, tint: "glass-overlay" },
  // Labels and round buttons on photos. Many per screen, so no lens.
  photo: { preset: "subtle", lens: false, tint: "glass-photo" },
};

/**
 * The glass material as a backdrop plate. Put it first inside the element
 * that should look like glass; that element must be positioned and a stacking
 * context (`relative isolate`, or `fixed` with a z-index) and carries the
 * radius, which the plate inherits. The plate fills it and sits behind its
 * content, so the element keeps its own tag, focus ring and overflow:
 * wrapping content in `GlassSurface` would put it in a `div` that clips.
 *
 * Do not give any ancestor a `filter`, an `opacity` below 1, a `mask`, a
 * `clip-path` or a `backdrop-filter`: it becomes the blur's backdrop root and
 * the glass shows nothing behind it.
 */
export function GlassPlate({ material, className }: { material: GlassMaterial; className?: string }) {
  const { preset, lens, tint } = materials[material];
  return (
    <GlassSurface
      aria-hidden="true"
      preset={preset}
      lens={lens}
      className={cn("pointer-events-none absolute inset-0 -z-10 rounded-[inherit]", tint, className)}
    />
  );
}
