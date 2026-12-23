import { Bath, BedDouble, Box, Ruler } from "lucide-react";
import Link from "next/link";

import { SaveButton } from "@/entities/saved/components/save-button";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { GlassPlate } from "@/shared/ui/glass";

import { savedProperty } from "../lib/saved-property";
import { formatArea, formatBedrooms, formatPrice } from "../lib/format";
import type { Property } from "../types";
import { ListingPhoto } from "./listing-photo";

const copy = messages.listings;

/**
 * Labels that sit on a photo: night glass and ivory text in both themes
 * (ADR-015). A `div`, because the glass plate inside it is one.
 */
const photoLabelClass =
  "absolute isolate flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-brand-ivory text-on-photo";

/**
 * A home in a rail or a results list. The whole card opens the home (the
 * title link is stretched over it); the heart sits above that link.
 *
 * `sizes` tells the browser how wide the photo is drawn; pass it whenever the
 * card is not in a rail.
 */
export function PropertyCard({
  property,
  sizes = "280px",
  preload = false,
  compact = false,
  className,
}: {
  property: Property;
  sizes?: string;
  /** Set on the first cards of a screen so their photos are not lazy-loaded. */
  preload?: boolean;
  /** A wider, shorter photo, for places with little height (the map sheet). */
  compact?: boolean;
  className?: string;
}) {
  return (
    <article className={cn("relative pressable", className)}>
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl bg-raised",
          compact ? "aspect-[16/9]" : "aspect-[4/3]",
        )}
      >
        <ListingPhoto photo={property.photo} sizes={sizes} preload={preload} />
        {property.hasTour3d ? (
          <div className={cn(photoLabelClass, "start-3 top-3")}>
            <GlassPlate material="photo" />
            <Box aria-hidden="true" className="size-3.5" />
            {copy.tour3d}
          </div>
        ) : null}
        {property.view ? (
          <div className={cn(photoLabelClass, "start-3 bottom-3")}>
            <GlassPlate material="photo" />
            <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-teal" />
            {copy.view(property.view)}
          </div>
        ) : null}
      </div>

      <SaveButton look="photo" item={savedProperty(property)} className="absolute end-2 top-2 z-10" />

      <div className="pt-3">
        <p className="font-display text-2xl leading-none text-foreground">
          {formatPrice(property.price)}
          {property.purpose === "rent" ? (
            <span className="font-sans text-sm text-muted-foreground"> {copy.perYear}</span>
          ) : null}
        </p>
        <h3 className="mt-2 truncate font-semibold text-foreground">
          <Link
            href={routes.property(property.id)}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
          >
            {property.title}
          </Link>
        </h3>
        <p className="truncate text-sm text-muted-foreground">
          {property.floor === undefined
            ? property.areaName
            : copy.areaAndFloor(property.areaName, property.floor)}
        </p>
        <PropertyFacts property={property} className="mt-2" />
      </div>
    </article>
  );
}

/** Bedrooms, bathrooms and size, each with its icon. */
export function PropertyFacts({ property, className }: { property: Property; className?: string }) {
  const facts = [
    { icon: BedDouble, label: formatBedrooms(property.bedrooms) },
    { icon: Bath, label: copy.bathrooms(property.bathrooms) },
    { icon: Ruler, label: formatArea(property.sizeSqft) },
  ];

  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground", className)}>
      {facts.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-center gap-1.5">
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </li>
      ))}
    </ul>
  );
}
