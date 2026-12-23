import { cva } from "class-variance-authority";

import { liquidItemClass, liquidSelectedClass } from "@/shared/lib/liquid";

/**
 * A two-or-three way switch (ADR-016): a `LiquidGroup` with a glass `track`
 * and `segmentedListClass`, whose options carry `segmentedItemVariants` and
 * `liquidItem(selected)`. Options can be buttons (state in React) or links
 * (state in the URL); a glass droplet slides to the selected one.
 */
export const segmentedListClass = "inline-grid auto-cols-fr grid-flow-col rounded-full p-1";

export const segmentedItemVariants = cva(
  [
    "inline-flex h-11 min-w-20 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors duration-200 select-none",
    liquidItemClass,
  ],
  {
    variants: {
      selected: {
        // Shown until the droplet is ready, then the droplet is the fill.
        true: [
          "bg-white/80 text-foreground shadow-sm shadow-black/10 dark:bg-white/12",
          liquidSelectedClass,
        ],
        false: "text-muted-foreground hover:text-foreground",
      },
    },
    defaultVariants: { selected: false },
  },
);
