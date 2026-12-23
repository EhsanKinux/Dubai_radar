import type { BuildingDetail, MarketStats } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";

import { formatAed, formatBedrooms, formatChange, formatDay, formatPerSqft, formatSqft } from "../lib/format";

const copy = messages.building;
const catalogueCopy = messages.catalogue;

export function StatTile({ label, stats }: { label: string; stats: MarketStats }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl text-foreground">
        {stats.medianPriceAed ? formatAed(stats.medianPriceAed) : copy.unknown}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {[
          stats.medianAedPerSqft ? formatPerSqft(stats.medianAedPerSqft) : null,
          catalogueCopy.records(stats.recordCount),
          stats.changePct12m === null || stats.changePct12m === undefined ? null : formatChange(stats.changePct12m),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </div>
  );
}

const optional = (value: number | null | undefined, format: (value: number) => string) =>
  value === null || value === undefined ? "" : format(value);

/**
 * Registered sales and rents for one building, with their summary. With no
 * records it says so plainly: no estimates and no sample figures (BE-022).
 */
export function BuildingMarket({ building }: { building: BuildingDetail }) {
  const { buy, rent } = building.market;
  const hasRecords = building.recentSales.length > 0 || building.recentRents.length > 0;

  return (
    <section aria-labelledby="building-market" className="grid grid-cols-1 gap-4">
      <h2 id="building-market" className="font-display text-[1.75rem] leading-tight text-foreground">
        {copy.marketTitle}
      </h2>

      {!hasRecords ? (
        <div className="rounded-2xl border border-dashed border-border p-4">
          <p className="font-semibold text-foreground">{catalogueCopy.noSales}</p>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{copy.noSalesBody}</p>
        </div>
      ) : (
        <>
          {buy || rent ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {buy ? <StatTile label={catalogueCopy.medianSale} stats={buy} /> : null}
              {rent ? <StatTile label={catalogueCopy.medianRent} stats={rent} /> : null}
            </div>
          ) : null}

          {building.recentSales.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <caption className="pb-2 text-start font-semibold text-foreground">{copy.salesTitle}</caption>
                <thead className="text-start text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.date}</th>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.type}</th>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.size}</th>
                    <th scope="col" className="py-2 text-end font-normal">{copy.table.price}</th>
                  </tr>
                </thead>
                <tbody>
                  {building.recentSales.map((sale, index) => (
                    <tr key={`${sale.date}-${index}`} className="border-t border-border">
                      <td className="py-2">{formatDay(sale.date)}</td>
                      <td className="py-2">
                        {[
                          catalogueCopy.types[sale.propertyType] ?? sale.propertyType,
                          optional(sale.bedrooms, formatBedrooms),
                          sale.isOffPlan ? catalogueCopy.offPlan : "",
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </td>
                      <td className="py-2">{optional(sale.sizeSqft, formatSqft)}</td>
                      <td className="py-2 text-end font-semibold">{formatAed(sale.priceAed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {building.recentRents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <caption className="pb-2 text-start font-semibold text-foreground">{copy.rentsTitle}</caption>
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.starts}</th>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.type}</th>
                    <th scope="col" className="py-2 text-start font-normal">{copy.table.size}</th>
                    <th scope="col" className="py-2 text-end font-normal">{copy.table.rent}</th>
                  </tr>
                </thead>
                <tbody>
                  {building.recentRents.map((rentRow, index) => (
                    <tr key={`${rentRow.startsOn}-${index}`} className="border-t border-border">
                      <td className="py-2">{formatDay(rentRow.startsOn)}</td>
                      <td className="py-2">
                        {[
                          catalogueCopy.types[rentRow.propertyType] ?? rentRow.propertyType,
                          optional(rentRow.bedrooms, formatBedrooms),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </td>
                      <td className="py-2">{optional(rentRow.sizeSqft, formatSqft)}</td>
                      <td className="py-2 text-end font-semibold">{formatAed(rentRow.annualRentAed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
