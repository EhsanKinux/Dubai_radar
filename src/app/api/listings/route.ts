import type { NextRequest } from "next/server";

import { parseSearchFiltersFrom } from "@/entities/listings/lib/search-params";
import { listingsService } from "@/entities/listings/services";

/** Enough for a cluster or a building's list; more than this is a search. */
const MAX_IDS = 50;

/**
 * GET /api/listings?ids=a,b,c
 * GET /api/listings?building=id&purpose=&type=&beds=
 *
 * Full homes for the map's bottom sheet: the one tapped, the homes in a
 * cluster, or the homes in a building that match the filters.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const building = params.get("building");
  const ids = params.get("ids");

  if (building) {
    const filters = parseSearchFiltersFrom(params);
    return Response.json(await listingsService.getBuildingProperties(building, filters));
  }

  if (ids) {
    const list = ids.split(",").filter(Boolean).slice(0, MAX_IDS);
    return Response.json(await listingsService.getProperties(list));
  }

  return Response.json({ error: "Pass ids or building" }, { status: 400 });
}
