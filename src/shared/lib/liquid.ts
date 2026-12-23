/**
 * Items of a `LiquidGroup` (ADR-016). Spread `liquidItem(selected)` on each
 * option, a button or a link: the glass droplet sits under the active one and
 * slides when `data-state` changes, which Glassy UI's indicator hook watches.
 */
export function liquidItem(selected: boolean) {
  return {
    "data-liquid-item": "",
    "data-state": selected ? "active" : "inactive",
  } as const;
}

/** Selectors the droplet is placed with (Glassy UI's `useLiquidIndicator`). */
export const liquidSelectors = {
  item: "[data-liquid-item]",
  selected: '[data-liquid-item][data-state="active"]',
} as const;

/** Every item sits above the droplet, which slides under its label. */
export const liquidItemClass = "relative z-[2]";

/**
 * For the selected item only: once the droplet is ready it stops drawing its
 * own fill, because the droplet is that fill now. Until scripts run (and with
 * JavaScript off) the item's own selected style shows instead.
 */
export const liquidSelectedClass =
  "in-data-[lg-indicator=ready]:border-transparent in-data-[lg-indicator=ready]:bg-transparent in-data-[lg-indicator=ready]:shadow-none";
