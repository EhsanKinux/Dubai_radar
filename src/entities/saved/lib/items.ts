import type { BuildingSummary, HomeSummary, MapBuilding, MapPrice, MarketStats } from "@/shared/api/generated/model";

import type { SavedBuildingItem, SavedHomeItem, SavedItem } from "../types";

/** One key for buildings and homes together. */
export const savedKey = ({ kind, id }: Pick<SavedItem, "kind" | "id">) => `${kind}:${id}`;

const fromStats = (stats: MarketStats | null | undefined) =>
  stats?.medianAedPerSqft
    ? {
        aedPerSqft: stats.medianAedPerSqft,
        medianAed: stats.medianPriceAed ?? undefined,
        records: stats.recordCount,
      }
    : undefined;

const fromMapPrice = (price: MapPrice | null | undefined) =>
  price ? { aedPerSqft: price.aedPerSqft, records: price.recordCount } : undefined;

export function savedBuilding(building: BuildingSummary): SavedBuildingItem {
  return {
    kind: "building",
    id: building.id,
    name: building.name,
    areaName: building.areaName,
    use: building.kind,
    floors: building.floors ?? undefined,
    heightMetres: building.heightMetres ?? undefined,
    completedYear: building.completedYear ?? undefined,
    buy: fromStats(building.market.buy),
    rent: fromStats(building.market.rent),
  };
}

/** From the map's sheet, which knows less; the account's answer fills in the rest. */
export function savedMapBuilding(building: MapBuilding): SavedBuildingItem {
  return {
    kind: "building",
    id: building.id,
    name: building.name,
    areaName: building.areaName,
    floors: building.floors ?? undefined,
    heightMetres: building.heightMetres ?? undefined,
    buy: fromMapPrice(building.buy),
    rent: fromMapPrice(building.rent),
  };
}

export function savedHome(home: HomeSummary): SavedHomeItem {
  return {
    kind: "home",
    id: home.id,
    name: home.title,
    areaName: home.areaName,
    purpose: home.purpose === "rent" ? "rent" : "buy",
    price: home.priceAed,
    bedrooms: home.bedrooms,
    bathrooms: home.bathrooms ?? undefined,
    sizeSqft: home.sizeSqft ?? undefined,
    listed: home.listed,
  };
}
