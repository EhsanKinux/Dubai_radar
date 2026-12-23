import type { NextRequest } from "next/server";

import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { parseSearchFiltersFrom } from "@/entities/listings/lib/search-params";
import { maxBedroomsFilter } from "@/entities/listings/schemas";

/**
 * GET /api/map/tiles/:set/:z/:x/:y?purpose=&type=&beds=&area=
 *
 * Vector tiles for the map (backend BE-034), passed on from the backend, which
 * only this server may call (ADR-017). Public and cacheable: a CDN in front
 * answers most of them. The filters apply to the `homes` set.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ set: string; z: string; x: string; y: string }> },
) {
  const { set, ...address } = await params;
  const [z, x, y] = [address.z, address.x, address.y].map(Number);
  if (![z, x, y].every(Number.isInteger)) return new Response(null, { status: 400 });

  const { purpose, type, bedrooms, area } = parseSearchFiltersFrom(request.nextUrl.searchParams);
  const homes = {
    purpose,
    type,
    area,
    minBedrooms: bedrooms,
    // The largest choice means "or more".
    maxBedrooms: bedrooms === maxBedroomsFilter ? undefined : bedrooms,
  };
  const tile = await catalogue.getMapTile(set, z, x, y, set === "homes" ? homes : undefined);
  if ("status" in tile) return new Response(null, { status: tile.status });

  // Sent as it is: Next.js drops an encoding a route sets, so shrinking tiles
  // on the way is the CDN's job.
  return new Response(tile.bytes, {
    headers: { "Content-Type": "application/vnd.mapbox-vector-tile", "Cache-Control": tile.cacheControl },
  });
}
