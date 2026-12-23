import { cva } from "class-variance-authority";

import { liquidItemClass, liquidSelectedClass } from "@/shared/lib/liquid";

/**
 * A filter chip, 44px tall so it is a full touch target. Styling only: put it
 * on a `Link` when choosing the chip navigates, or on a `button`. In a
 * single-choice row, wrap the chips in a `LiquidGroup` and add
 * `liquidItem(selected)`: the glass droplet then marks the choice (ADR-016).
 * Unselected chips are translucent, so the droplet shows through them as it
 * slides past.
 */
export const chipVariants = cva(
  [
    "inline-flex h-11 shrink-0 items-center justify-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-200 select-none",
    liquidItemClass,
  ],
  {
    variants: {
      selected: {
        // Tinted, not filled: solid sand is kept for the one primary action.
        true: ["border-primary bg-primary/10 text-primary", liquidSelectedClass],
        false: "border-input bg-foreground/[0.03] text-foreground hover:bg-foreground/[0.07]",
      },
    },
    defaultVariants: { selected: false },
  },
);
