import Link from "next/link";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

import { formatArea, formatBedrooms, formatPrice } from "../lib/format";
import type { Property } from "../types";
import { ListingPhoto } from "./listing-photo";

const copy = messages.listings;

/** A home as one compact row: for lists inside sheets, where cards are too tall. */
export function PropertyRow({ property }: { property: Property }) {
  return (
    <Link
      href={routes.property(property.id)}
      className="flex items-center gap-3 rounded-2xl p-2 transition-colors duration-200 hover:bg-raised active:bg-raised"
    >
      <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-raised">
        <ListingPhoto photo={property.photo} sizes="64px" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl leading-none text-foreground">
          {formatPrice(property.price)}
          {property.purpose === "rent" ? (
            <span className="font-sans text-xs text-muted-foreground"> {copy.perYear}</span>
          ) : null}
        </span>
        <span className="mt-1 block truncate text-sm font-semibold text-foreground">
          {property.title}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {formatBedrooms(property.bedrooms)}, {formatArea(property.sizeSqft)}
          {property.floor === undefined ? "" : `, ${copy.floorShort(property.floor)}`}
        </span>
      </span>
    </Link>
  );
}
