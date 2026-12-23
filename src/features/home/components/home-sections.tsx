import Link from "next/link";

import { BuildingCard } from "@/entities/catalogue/components/building-card";
import { SourcesNote } from "@/entities/catalogue/components/sources-note";
import { buildingSearchHref, formatPerSqft } from "@/entities/catalogue/lib/format";
import { priceLevel, priceScale, type PriceScale } from "@/entities/catalogue/lib/price-scale";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import type { Area } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { SectionHeader } from "@/shared/layout/screen";
import { Rail, RailItem } from "@/shared/ui/rail";
import { WhenSeen } from "@/shared/ui/when-seen";

import { exploreTowers } from "../data/explore";
import { explorePictures } from "../data/pictures";
import { pricedCommunities, type PricedCommunity } from "../lib/price-map";
import { BiggestSales } from "./biggest-sales";
import { ExploreCard } from "./explore-card";
import { PriceMap } from "./price-map";

const copy = messages.home;
const AREAS_SHOWN = 12;
const BUILDINGS_SHOWN = 12;
const SALES_SHOWN = 6;
const whole = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

const seeAllClass =
  "-my-2 inline-flex min-h-12 shrink-0 items-center rounded-lg text-sm font-semibold text-primary underline-offset-4 hover:underline";

/** What can be walked around: Creek Harbour, and the towers our data knows. */
export async function ExploreSection() {
  const known = await catalogue.getBuildingShapes(exploreTowers.map(({ id }) => id));
  // Nothing at all means that the API could not say: then they all stay.
  const towers = known.size === 0 ? exploreTowers : exploreTowers.filter(({ id }) => known.has(id));

  return (
    <section aria-labelledby="home-explore" className="grid grid-cols-1 gap-4">
      <SectionHeader id="home-explore" title={copy.exploreTitle} description={copy.exploreBody} />
      <Rail className="gap-3 lg:flex lg:gap-4">
        <RailItem className="w-[17.5rem] lg:w-auto lg:flex-[1.9]">
          <ExploreCard href={routes.creekHarbour()} {...copy.explore.creek} picture={explorePictures.creek} />
        </RailItem>
        {towers.map(({ id, ...tower }) => (
          <RailItem key={id} className="w-[12.5rem] lg:w-auto lg:flex-1">
            <ExploreCard href={routes.building3d(id)} {...tower} />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}

const salesOf = (area: Area) => area.market.buy?.recordCount ?? 0;

/** Does it stand well inside the picture in both layouts? */
const inView = ({ tall, wide }: PricedCommunity) =>
  Math.abs(tall[0]) < 30 && Math.abs(tall[1]) < 30 && Math.abs(wide[0]) < 40 && Math.abs(wide[1]) < 20;

/** Dubai in the colours of its prices, and the communities with the most registered sales. */
export async function AreasSection() {
  const [areas, summary] = await Promise.all([catalogue.getAreas(), catalogue.getMapSummary()]);
  const scale = priceScale(summary.prices, "buy");
  const communities = scale ? pricedCommunities(areas, scale) : [];
  const first = communities.filter(inView).sort((a, b) => b.sales - a.sales)[0];
  const listed = [...areas]
    .sort((a, b) => salesOf(b) - salesOf(a) || b.buildingCount - a.buildingCount)
    .slice(0, AREAS_SHOWN);

  return (
    <section aria-labelledby="home-areas" className="grid grid-cols-1 gap-2">
      {/* On computers this stands over the sea, left of the Palm. */}
      <div className="relative z-10">
        <SectionHeader id="home-areas" title={copy.areasTitle}>
          <Link href={routes.map} className={seeAllClass}>
            {copy.areasMap.open}
          </Link>
        </SectionHeader>
        <div className="mt-1 grid grid-cols-1 gap-4 sm:max-w-md lg:max-w-52 xl:max-w-60">
          <p className="text-sm text-pretty text-muted-foreground">{copy.areasBody}</p>
          {scale ? <PriceKey scale={scale} /> : null}
        </div>
      </div>
      {first ? (
        <WhenSeen>
          <PriceMap
            communities={communities}
            first={first}
            className="mx-safe-bleed -mt-8 h-[29rem] sm:h-[36rem] md:mx-0 md:-mt-4 md:h-[27rem] lg:-mt-36 lg:h-[30rem] xl:h-[36rem]"
          />
        </WhenSeen>
      ) : null}
      <ul className="mx-safe-bleed grid snap-x snap-mandatory auto-cols-[86%] grid-flow-col grid-rows-4 scroll-px-safe gap-x-6 scrollbar-none overflow-x-auto overscroll-x-contain px-safe sm:mx-0 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-2 sm:grid-rows-none sm:gap-x-8 sm:overflow-visible sm:px-0 xl:grid-cols-3">
        {listed.map((area) => (
          <li key={area.id} className="snap-start border-b border-border">
            <AreaRow area={area} scale={scale} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A community in the list, with the colour it has on the map. */
function AreaRow({ area, scale }: { area: Area; scale: PriceScale | null }) {
  const { buy } = area.market;
  const price = buy?.medianAedPerSqft;
  return (
    <Link href={buildingSearchHref({ area: area.id })} className="block py-2.5 pressable">
      <span className="flex items-center gap-2 font-semibold text-foreground">
        {price && scale ? (
          <span
            aria-hidden="true"
            className="price-color size-2.5 shrink-0 rounded-full bg-(--color)"
            style={{ "--level": priceLevel(price, scale) } as React.CSSProperties}
          />
        ) : null}
        {area.name}
      </span>
      <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
        {buy ? messages.catalogue.salesCount(buy.recordCount) : messages.catalogue.buildingCount(area.buildingCount)}
        {price ? <span className="shrink-0 font-semibold text-foreground">{formatPerSqft(price)}</span> : null}
      </span>
    </Link>
  );
}

/** What the colours mean, with the prices at both ends. */
function PriceKey({ scale }: { scale: PriceScale }) {
  return (
    <div>
      <div aria-hidden="true" className="price-scale h-1.5 rounded-full" />
      <p className="mt-1.5 flex justify-between gap-4 text-xs text-muted-foreground tabular-nums">
        <span>{copy.areasMap.upTo(whole.format(scale.low))}</span>
        <span>{copy.areasMap.from(whole.format(scale.high))}</span>
      </p>
    </div>
  );
}

/** Buildings with the most records, then the tallest: small models on a shelf. */
export async function BuildingsSection() {
  const { buildings } = await catalogue.listBuildings({ limit: BUILDINGS_SHOWN });
  const shapes = await catalogue.getBuildingShapes(buildings.map(({ id }) => id));

  return (
    <section aria-labelledby="home-buildings" className="grid grid-cols-1 gap-4">
      <SectionHeader id="home-buildings" title={copy.buildingsTitle} description={copy.buildingsBody}>
        <Link href={buildingSearchHref({})} className={seeAllClass}>
          {copy.seeAll}
        </Link>
      </SectionHeader>
      <WhenSeen>
        <Rail className="gap-0 lg:grid-cols-4 lg:gap-x-0 lg:gap-y-8 xl:grid-cols-6">
          {buildings.map((building, index) => (
            <RailItem key={building.id} className="w-44" style={{ "--place": index % 6 } as React.CSSProperties}>
              <BuildingCard building={building} shapes={shapes.get(building.id)?.shapes} />
            </RailItem>
          ))}
        </Rail>
      </WhenSeen>
    </section>
  );
}

/** The biggest registered sales of the last 30 days, or why there are none. */
export async function RecentSalesSection() {
  const sales = await catalogue.getRecentSales(SALES_SHOWN);

  return (
    <section aria-labelledby="home-sales" className="grid grid-cols-1 gap-4">
      <SectionHeader id="home-sales" title={copy.salesTitle} />
      {sales.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-pretty text-muted-foreground">
          {copy.salesEmpty}
        </p>
      ) : (
        <BiggestSales sales={sales} />
      )}
    </section>
  );
}

export async function SourcesSection() {
  return <SourcesNote sources={await catalogue.getSources()} />;
}

/** Holds a section's place while it loads. */
export function SectionSkeleton({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-4">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-raised" />
      <div className={`animate-pulse rounded-3xl bg-raised ${className}`} />
    </div>
  );
}
