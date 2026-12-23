"use client";

import { Eye } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatTile } from "@/entities/catalogue/components/building-market";
import { SideCard } from "@/entities/catalogue/components/building-views";
import { SourcesNote } from "@/entities/catalogue/components/sources-note";
import { formatAed, formatBedrooms, formatDay, formatSqft, kindLabel } from "@/entities/catalogue/lib/format";
import type { BuildingDetail, BuildingModel } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { liquidItem } from "@/shared/lib/liquid";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { LiquidGroup } from "@/shared/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/shared/ui/segmented";

const copy = messages.building3d;
const buildingCopy = messages.building;
const catalogueCopy = messages.catalogue;

const tabs = ["views", "market", "about"] as const;
type Tab = (typeof tabs)[number];
const LATEST = 5;

function ViewsTab({
  building,
  model,
  flat,
  floor,
  metres,
  lookoutSide,
  onLookOut,
}: {
  building: BuildingDetail;
  model: BuildingModel;
  flat: boolean;
  floor: number;
  metres: number;
  lookoutSide: number | null;
  onLookOut: (side: number) => void;
}) {
  const { views } = building;
  if (flat) {
    return (
      <div>
        <p className="font-display text-2xl leading-tight text-foreground">{copy.flat.title}</p>
        <p className="mt-2 text-sm text-pretty text-muted-foreground">
          {model.shapes.length > 0 ? copy.flat.outline : copy.flat.place}
        </p>
        <p className="mt-2 text-sm text-pretty text-muted-foreground">{copy.flat.later}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <div>
        <p className="font-display text-2xl leading-tight text-foreground" aria-live="polite">
          {copy.floor.value(floor, metres)}
        </p>
        {views ? <p className="mt-1 text-sm text-pretty text-muted-foreground">{copy.floor.openHint}</p> : null}
      </div>
      {views ? (
        <>
          <ul className="grid gap-2">
            {views.sides
              .map((side, index) => ({ side, index }))
              .sort((a, b) => a.side.bearing - b.side.bearing)
              .map(({ side, index }) => (
                <SideCard key={index} side={side} floor={floor} active={index === lookoutSide}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-2"
                    aria-pressed={index === lookoutSide}
                    aria-label={`${copy.lookout.enter}: ${buildingCopy.views.directions[side.facing] ?? side.facing}`}
                    onClick={() => onLookOut(index)}
                  >
                    <Eye />
                    {index === lookoutSide ? copy.lookout.current : copy.lookout.enter}
                  </Button>
                </SideCard>
              ))}
          </ul>
          <p className="text-xs text-pretty text-muted-foreground">
            {buildingCopy.views.floorsSource[views.floorsSource] ?? ""}{" "}
            {buildingCopy.views.calculatedOn(formatDay(views.calculatedOn))}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{buildingCopy.views.notCalculated}</p>
      )}
    </div>
  );
}

/** A record as one line: what and when on the left, how much on the right. */
function RecordLine({ what, when, amount }: { what: string; when: string; amount: string }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2">
      <span className="min-w-0">
        <span className="block text-foreground">{what}</span>
        <span className="block text-xs text-muted-foreground">{when}</span>
      </span>
      <span className="shrink-0 font-semibold text-foreground tabular-nums">{amount}</span>
    </li>
  );
}

function describe(type: string, bedrooms?: number | null, size?: number | null): string {
  return [
    catalogueCopy.types[type] ?? type,
    bedrooms == null ? null : formatBedrooms(bedrooms),
    size == null ? null : formatSqft(size),
  ]
    .filter(Boolean)
    .join(", ");
}

function MarketTab({ building }: { building: BuildingDetail }) {
  const { buy, rent } = building.market;
  const { recentSales, recentRents } = building;
  if (recentSales.length === 0 && recentRents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-4">
        <p className="font-semibold text-foreground">{catalogueCopy.noSales}</p>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{buildingCopy.noSalesBody}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 text-sm">
      {buy ? <StatTile label={catalogueCopy.medianSale} stats={buy} /> : null}
      {rent ? <StatTile label={catalogueCopy.medianRent} stats={rent} /> : null}
      {recentSales.length > 0 ? (
        <section aria-labelledby="model-sales">
          <h2 id="model-sales" className="font-semibold text-foreground">
            {copy.market.latestSales}
          </h2>
          <ul className="divide-y divide-border">
            {recentSales.slice(0, LATEST).map((sale, index) => (
              <RecordLine
                key={index}
                what={describe(sale.propertyType, sale.bedrooms, sale.sizeSqft)}
                when={formatDay(sale.date)}
                amount={formatAed(sale.priceAed)}
              />
            ))}
          </ul>
        </section>
      ) : null}
      {recentRents.length > 0 ? (
        <section aria-labelledby="model-rents">
          <h2 id="model-rents" className="font-semibold text-foreground">
            {copy.market.latestRents}
          </h2>
          <ul className="divide-y divide-border">
            {recentRents.slice(0, LATEST).map((row, index) => (
              <RecordLine
                key={index}
                what={describe(row.propertyType, row.bedrooms, row.sizeSqft)}
                when={formatDay(row.startsOn)}
                amount={formatAed(row.annualRentAed)}
              />
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-pretty text-muted-foreground">{copy.market.noFloors}</p>
      <Button asChild variant="secondary" size="sm" className="justify-self-start">
        <Link href={routes.building(building.id)}>{copy.market.all}</Link>
      </Button>
    </div>
  );
}

function AboutTab({ building, model, flat }: { building: BuildingDetail; model: BuildingModel; flat: boolean }) {
  const { about } = copy;
  const facts: [string, string | number | null | undefined][] = [
    [buildingCopy.kind, kindLabel(building.kind)],
    [buildingCopy.floors, building.floors],
    [buildingCopy.height, building.heightMetres ? catalogueCopy.height(building.heightMetres) : null],
    [buildingCopy.completed, building.completedYear],
    [buildingCopy.developer, building.developer],
    [buildingCopy.project, building.project],
  ];
  const height = Math.round(model.heightMetres ?? 0);
  const real = flat
    ? [model.shapes.length > 0 ? about.realOutline : about.realPlace]
    : [
        model.detailed ? about.realDetailed : about.realOutline,
        model.heightSource === "measured" ? about.height.measured(height) : about.height.levels(height),
        model.floors && model.floorMetres ? about.floors(model.floors, model.floorMetres.toFixed(1)) : null,
      ].filter((line) => line !== null);
  return (
    <div className="grid gap-5 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-foreground">{value ?? buildingCopy.unknown}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="model-nearby">
        <h2 id="model-nearby" className="font-semibold text-foreground">
          {buildingCopy.nearbyTitle}
        </h2>
        {building.nearby.length === 0 ? (
          <p className="mt-1 text-muted-foreground">{buildingCopy.nearbyEmpty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {building.nearby.map((place, index) => (
              <RecordLine
                key={index}
                what={place.name}
                when={buildingCopy.placeKinds[place.category] ?? place.category}
                amount={buildingCopy.distance(place.distanceMetres)}
              />
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="model-real" className="grid gap-1 text-pretty text-muted-foreground">
        <h2 id="model-real" className="font-semibold text-foreground">
          {about.realTitle}
        </h2>
        {real.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <h2 className="mt-3 font-semibold text-foreground">{about.illustrativeTitle}</h2>
        <p>{flat ? about.illustrativeFlat : about.illustrative}</p>
      </section>
      <SourcesNote sources={building.sources} />
    </div>
  );
}

/** Everything known about the building, beside (or under) its model. */
export function ViewerPanel({
  building,
  model,
  flat,
  floor,
  metres,
  lookoutSide,
  onLookOut,
}: {
  building: BuildingDetail;
  model: BuildingModel;
  /** No height is recorded: only the outline is drawn. */
  flat: boolean;
  floor: number;
  metres: number;
  lookoutSide: number | null;
  onLookOut: (side: number) => void;
}) {
  const [tab, setTab] = useState<Tab>("views");
  return (
    <>
      <div className="shrink-0 px-4 pt-4 pb-3">
        <LiquidGroup
          role="group"
          aria-label={copy.tabsLabel}
          track
          draggable
          className={cn(segmentedListClass, "grid w-full")}
        >
          {tabs.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={tab === option}
              {...liquidItem(tab === option)}
              onClick={() => setTab(option)}
              className={segmentedItemVariants({ selected: tab === option })}
            >
              {copy.tabs[option]}
            </button>
          ))}
        </LiquidGroup>
      </div>
      {/* Keyed by tab, so each opens at its top. */}
      <div key={tab} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-safe">
        {tab === "views" ? (
          <ViewsTab
            building={building}
            model={model}
            flat={flat}
            floor={floor}
            metres={metres}
            lookoutSide={lookoutSide}
            onLookOut={onLookOut}
          />
        ) : tab === "market" ? (
          <MarketTab building={building} />
        ) : (
          <AboutTab building={building} model={model} flat={flat} />
        )}
      </div>
    </>
  );
}
