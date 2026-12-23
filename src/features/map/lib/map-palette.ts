/**
 * Map colours, read from CSS tokens so the design system stays the single
 * source of colour (docs/DESIGN_SYSTEM.md). The map is always light (ADR-013):
 * pass an element inside the map's `data-theme="light"` subtree so the app
 * tokens resolve to their light values whatever the app theme is.
 * Browser-only.
 */
export interface MapPalette {
  land: string;
  road: string;
  roadMajor: string;
  building: string;
  sky: string;
  haze: string;
  sun: string;
  label: string;
  labelStrong: string;
  halo: string;
  /** Bright sand that reads on photos: community outlines and names. */
  highlight: string;
  /** Sand: homes, selection. */
  accent: string;
  /** Deeper sand: the top of colour ramps. */
  accentStrong: string;
  accentForeground: string;
  /** Teal: places, apartment markers, "low" on ramps. */
  signal: string;
  /** Registered prices, low to high: light to dark, and never the sand of a selection. */
  priceLow: string;
  priceMid: string;
  priceHigh: string;
  /** Buildings with the chosen view, and those we are not sure about. */
  viewClear: string;
  viewUnsure: string;
  background: string;
  foreground: string;
  muted: string;
}

const tokens: Record<keyof MapPalette, string> = {
  land: "--map-land",
  road: "--map-road",
  roadMajor: "--map-road-major",
  building: "--map-building",
  sky: "--map-sky",
  haze: "--map-haze",
  sun: "--map-sun",
  label: "--map-label",
  labelStrong: "--map-label-strong",
  halo: "--map-halo",
  highlight: "--map-highlight",
  accent: "--primary",
  accentStrong: "--primary-hover",
  accentForeground: "--primary-foreground",
  signal: "--signal",
  priceLow: "--map-price-low",
  priceMid: "--map-price-mid",
  priceHigh: "--map-price-high",
  viewClear: "--map-view-clear",
  viewUnsure: "--map-view-unsure",
  background: "--background",
  foreground: "--foreground",
  muted: "--muted-foreground",
};

/** Reads "#rrggbb" and the short "#rgb" a CSS minifier may turn it into. */
function hexChannels(hex: string): [number, number, number] {
  const raw = hex.trim().replace("#", "");
  const value = raw.length === 3 ? [...raw].map((digit) => digit + digit).join("") : raw;
  const [r, g, b] = [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
  return [r, g, b];
}

/** "#rrggbb" with an alpha, as rgba(); colour ramps fade in from transparent. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexChannels(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** "#rrggbb" as 0–1 channels, for WebGL uniforms. */
export function toUnitRgb(hex: string): [number, number, number] {
  return hexChannels(hex).map((channel) => channel / 255) as [number, number, number];
}

export function readMapPalette(element: Element): MapPalette {
  const style = getComputedStyle(element);
  return Object.fromEntries(
    Object.entries(tokens).map(([key, token]) => [key, style.getPropertyValue(token).trim()]),
  ) as unknown as MapPalette;
}
