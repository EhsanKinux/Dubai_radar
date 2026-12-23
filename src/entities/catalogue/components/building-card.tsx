import { Building2 } from "lucide-react";
import Link from "next/link";

import { SaveButton } from "@/entities/saved/components/save-button";
import { savedBuilding } from "@/entities/saved/lib/items";
import type { BuildingSummary, ModelShape } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { formatPerSqft, kindLabel } from "../lib/format";
import { BuildingDrawing } from "./building-drawing";

const copy = messages.catalogue;

/** Floors, height and year, whichever are recorded. */
export function buildingFacts(building: BuildingSummary): string {
  return [
    building.floors ? copy.floors(building.floors) : null,
    building.heightMetres ? copy.height(building.heightMetres) : null,
    building.completedYear ? copy.completed(building.completedYear) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What the market line says: the median sale (or yearly rent) per sq ft, or that there are no records. */
function marketLine(building: BuildingSummary, purpose: "buy" | "rent" = "buy"): string {
  const psf = building.market[purpose]?.medianAedPerSqft;
  if (!psf) return purpose === "rent" ? copy.noRents : copy.noSales;
  return purpose === "rent" ? copy.perSqftYear(Math.round(psf).toLocaleString("en-AE")) : formatPerSqft(psf);
}

/**
 * A building for rails and grids: a small model of it on a shelf that runs on
 * from one to the next. The title's link is stretched over it; the heart sits
 * above that.
 */
export function BuildingCard({
  building,
  shapes,
  className,
}: {
  building: BuildingSummary;
  /** Its drawing; without it the shelf holds a sign for a building. */
  shapes?: ModelShape[];
  className?: string;
}) {
  return (
    <article className={cn("relative flex h-full flex-col pressable", className)}>
      <div className="flex h-56 items-end justify-center border-b border-border px-2 pb-3">
        {shapes ? (
          <BuildingDrawing shapes={shapes} floors={building.floors} className="h-[10.625rem] w-40 max-w-full" />
        ) : (
          <Building2 aria-hidden="true" className="mb-4 size-10 text-muted-foreground" />
        )}
      </div>
      <div className="px-2 pt-3">
        <h3 className="leading-tight font-semibold text-balance text-foreground">
          <Link
            href={routes.building(building.id)}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {building.name}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">{building.areaName}</p>
        <p className="mt-1 text-sm font-semibold text-foreground">{marketLine(building)}</p>
      </div>
      <SaveButton item={savedBuilding(building)} className="absolute end-0 top-0 z-10" />
    </article>
  );
}

/** A building as one compact row, for search results. */
export function BuildingRow({ building, purpose }: { building: BuildingSummary; purpose?: "buy" | "rent" }) {
  const facts = buildingFacts(building);
  return (
    <div className="flex items-center gap-1 rounded-2xl pe-1 transition-colors duration-200 hover:bg-raised has-[a:active]:bg-raised">
      <Link
        href={routes.building(building.id)}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl p-3"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-raised">
          <Building2 aria-hidden="true" className="size-5 text-primary" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-foreground">{building.name}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {building.areaName} · {kindLabel(building.kind)}
            {facts ? ` · ${facts}` : ""}
          </span>
        </span>
        <span className="hidden shrink-0 text-sm font-semibold text-foreground sm:block">
          {marketLine(building, purpose)}
        </span>
      </Link>
      <SaveButton item={savedBuilding(building)} />
    </div>
  );
}
