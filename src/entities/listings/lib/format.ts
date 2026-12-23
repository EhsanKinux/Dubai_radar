import { messages } from "@/shared/i18n";

const copy = messages.listings;

const wholeNumber = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

/** "AED 2,450,000". The currency code is spelled out, as Dubai listings do. */
export function formatPrice(amount: number): string {
  return `AED ${wholeNumber.format(amount)}`;
}

export function formatArea(sqft: number): string {
  return copy.sizeSqft(wholeNumber.format(sqft));
}

export function formatBedrooms(bedrooms: number): string {
  return bedrooms === 0 ? copy.studio : copy.bedrooms(bedrooms);
}

/** "north-east" for a compass bearing in degrees. */
export function formatDirection(bearing: number): string {
  const compass = messages.map.compass;
  const index = Math.round((((bearing % 360) + 360) % 360) / 45) % compass.length;
  return compass[index];
}

/** "Faces north-east, towards Burj Khalifa", for a unit with a known facing. */
export function formatFacing(property: { facing?: number; view?: string }): string | undefined {
  if (property.facing === undefined) return undefined;
  return messages.map.unit.faces(formatDirection(property.facing), property.view);
}
