import { GlassPlate } from "@/components/ui/glass";
import type { ListingPurpose } from "@/features/listings/types";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { priceRange } from "../lib/map-layers";

const copy = messages.map.layers.priceLegend;
const number = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

/**
 * Key for the price grid: the same ramp as the map, with its end values. A
 * glass control floating on the map (ADR-015).
 */
export function PriceLegend({ purpose, className }: { purpose: ListingPurpose; className?: string }) {
  const [low, high] = priceRange[purpose];
  return (
    <div className={cn("relative isolate grid w-56 gap-1.5 rounded-2xl px-3 py-2.5", className)}>
      <GlassPlate material="control" />
      <p className="text-xs font-semibold text-foreground">{copy.unit[purpose]}</p>
      <div
        aria-hidden="true"
        className="h-2 rounded-full bg-linear-to-r from-signal via-primary to-primary-hover rtl:bg-linear-to-l"
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          {copy.low} ({number.format(low)})
        </span>
        <span>
          {copy.high} ({number.format(high)}+)
        </span>
      </div>
    </div>
  );
}
