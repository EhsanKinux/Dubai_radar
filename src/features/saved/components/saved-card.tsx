import Link from "next/link";

import { formatAed, formatBedrooms, formatPerSqft, formatSqft, kindLabel } from "@/entities/catalogue/lib/format";
import { SaveButton } from "@/entities/saved/components/save-button";
import { removeSavedEntry } from "@/entities/saved/lib/sync";
import type { SavedBuildingItem, SavedEntry, SavedHomeItem } from "@/entities/saved/types";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

const copy = messages.saved;
const catalogue = messages.catalogue;

/** One saved building or home. The title's link is stretched over the card; the heart sits above it. */
export function SavedCard({ entry }: { entry: SavedEntry }) {
  const { item } = entry;
  const href =
    item.kind === "building" ? routes.building(item.id) : item.listed ? routes.property(item.id) : undefined;
  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-4",
        href && "pressable hover:border-primary",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg leading-tight font-semibold text-balance text-foreground">
            {href ? (
              <Link
                href={href}
                className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
              >
                {item.name}
              </Link>
            ) : (
              item.name
            )}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {item.areaName} · {item.kind === "building" ? buildingFacts(item) : homeFacts(item)}
          </p>
        </div>
        <SaveButton item={item} onPress={() => void removeSavedEntry(entry)} className="z-10 -me-2 -mt-2" />
      </div>
      <div className="mt-auto">
        {item.kind === "building" ? <BuildingPrices building={item} /> : <HomePrice home={item} />}
      </div>
    </article>
  );
}

function buildingFacts(building: SavedBuildingItem): string {
  return [
    kindLabel(building.use ?? "unknown"),
    building.floors ? catalogue.floors(building.floors) : null,
    building.completedYear ? catalogue.completed(building.completedYear) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function homeFacts(home: SavedHomeItem): string {
  return [formatBedrooms(home.bedrooms), home.sizeSqft ? formatSqft(home.sizeSqft) : null].filter(Boolean).join(" · ");
}

/** The registered prices of the last 12 months, sales and rents side by side. */
function BuildingPrices({ building }: { building: SavedBuildingItem }) {
  const columns = [
    { label: catalogue.medianSale, price: building.buy, none: catalogue.noSales },
    { label: catalogue.medianRent, price: building.rent, none: catalogue.noRents },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
      {columns.map(({ label, price, none }) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          {price ? (
            <dd className="mt-0.5 grid">
              {price.medianAed ? (
                <span className="font-semibold text-foreground">{formatAed(price.medianAed)}</span>
              ) : null}
              <span className={price.medianAed ? "text-muted-foreground" : "font-semibold text-foreground"}>
                {formatPerSqft(price.aedPerSqft)}
              </span>
              <span className="text-xs text-muted-foreground">{catalogue.records(price.records)}</span>
            </dd>
          ) : (
            <dd className="mt-0.5 text-muted-foreground">{none}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function HomePrice({ home }: { home: SavedHomeItem }) {
  if (!home.listed) return <p className="text-sm text-muted-foreground">{copy.notListed}</p>;
  return (
    <p className="font-display text-2xl leading-none text-foreground">
      {formatAed(home.price)}
      {home.purpose === "rent" ? (
        <span className="font-sans text-sm text-muted-foreground"> {messages.listings.perYear}</span>
      ) : null}
    </p>
  );
}
