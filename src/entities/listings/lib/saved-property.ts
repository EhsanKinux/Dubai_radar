import type { SavedHomeItem } from "@/entities/saved/types";

import type { Property } from "../types";

/** A listed home as the saved list keeps it. */
export function savedProperty(property: Property): SavedHomeItem {
  return {
    kind: "home",
    id: property.id,
    name: property.title,
    areaName: property.areaName,
    purpose: property.purpose,
    price: property.price,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    sizeSqft: property.sizeSqft,
    listed: true,
  };
}
