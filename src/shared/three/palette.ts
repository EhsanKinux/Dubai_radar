/**
 * The 3D page's colours, read from CSS tokens so the design system stays the
 * single source of colour. Browser-only.
 */
const tokens = {
  glass: "--model-glass",
  plate: "--model-plate",
  around: "--model-around",
  flat: "--model-flat",
  ground: "--model-ground",
  water: "--model-water",
  park: "--model-park",
  haze: "--model-haze",
  sky: "--model-sky",
  sun: "--model-sun",
  highlight: "--map-highlight",
  halo: "--map-halo",
} as const;

export type ModelPalette = Record<keyof typeof tokens, string>;

export function readModelPalette(): ModelPalette {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    Object.entries(tokens).map(([key, token]) => [key, style.getPropertyValue(token).trim()]),
  ) as ModelPalette;
}
