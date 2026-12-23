import Link from "next/link";

import { formatAed, formatBedrooms, formatDay, formatPerSqft, formatSqft } from "@/entities/catalogue/lib/format";
import type { RecentSale } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";

const nameOf = (sale: RecentSale) => sale.buildingName ?? sale.areaName;

/** "5 beds, 11,567 sq ft, 18 Dec 2026", as far as it is recorded. */
function factsOf(sale: RecentSale): string {
  return [
    sale.bedrooms === null || sale.bedrooms === undefined ? null : formatBedrooms(sale.bedrooms),
    sale.sizeSqft ? formatSqft(sale.sizeSqft) : null,
    formatDay(sale.date),
  ]
    .filter(Boolean)
    .join(", ");
}

/** The sale's place: a link when we know the building. It covers the row it stands in. */
function Place({ sale, className }: { sale: RecentSale; className?: string }) {
  if (!sale.buildingId) return <span className={className}>{nameOf(sale)}</span>;
  return (
    <Link
      href={routes.building(sale.buildingId)}
      className={cn("underline-offset-4 after:absolute after:inset-0 hover:underline", className)}
    >
      {nameOf(sale)}
    </Link>
  );
}

/** The largest sale in large figures, and the next ones measured against it. */
export function BiggestSales({ sales }: { sales: RecentSale[] }) {
  const [largest, ...others] = sales;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-12">
      <div className="relative self-start">
        <p className="font-display text-[clamp(2.25rem,13.5vw,3.25rem)] leading-none text-primary sm:text-7xl">
          {formatAed(largest.priceAed)}
        </p>
        <Place sale={largest} className="mt-3 block text-lg font-semibold text-foreground" />
        <p className="text-sm text-muted-foreground">{factsOf(largest)}</p>
        {largest.aedPerSqft ? (
          <p className="mt-1 text-sm font-semibold text-foreground">{formatPerSqft(largest.aedPerSqft)}</p>
        ) : null}
      </div>
      <ol start={2} className="grid gap-4">
        {others.map((sale, index) => (
          <li key={`${sale.date}-${index}`} className="relative">
            <div className="flex items-baseline justify-between gap-4">
              <Place sale={sale} className="min-w-0 font-semibold text-foreground" />
              <span className="shrink-0 font-display text-xl leading-tight text-foreground">
                {formatAed(sale.priceAed)}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{factsOf(sale)}</p>
            <div aria-hidden="true" className="mt-2 h-1 rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(sale.priceAed / largest.priceAed) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
