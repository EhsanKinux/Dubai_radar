import type { MapPriceScale } from "@/shared/api/generated/model";

/** Where the price colours begin and end, in AED per square foot. */
export interface PriceScale {
  low: number;
  high: number;
}

/** Round ends for the price colours, so the key reads as prices and not as statistics. */
const steps = { buy: 100, rent: 5 };

/** The price scale for a purpose; `null` when nothing is registered for it. */
export function priceScale(prices: MapPriceScale[], purpose: keyof typeof steps): PriceScale | null {
  const found = prices.find((scale) => scale.purpose === purpose);
  if (!found) return null;
  const step = steps[purpose];
  const low = Math.round(found.low / step) * step;
  return { low, high: Math.max(low + step, Math.round(found.high / step) * step) };
}

/** Where a price stands between the two ends, from 0 to 1. */
export function priceLevel(price: number, { low, high }: PriceScale): number {
  return Math.min(1, Math.max(0, (price - low) / (high - low)));
}

/** With fewer records than this a price is shown paler: one sale can mislead. */
export const FEW_RECORDS = 5;
