import type { NextRequest } from "next/server";

import { parseSearchFiltersFrom } from "@/features/listings/lib/search-params";
import { listingsService } from "@/features/listings/services";
import { toListingFeatureCollection } from "@/features/map/lib/listing-features";
import { parseBBox } from "@/lib/geo";

/**
 * GET /api/map/listings?bbox=w,s,e,n&purpose=&type=&beds=&area=
 *
 * The homes inside a map viewport as GeoJSON points, for the map's clustered
 * source. The map snaps `bbox` to a grid so panning repeats the same URLs,
 * and the response may be cached briefly by the browser and any CDN.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const bbox = parseBBox(params.get("bbox"));
  if (!bbox) {
    return Response.json({ error: "bbox must be west,south,east,north" }, { status: 400 });
  }

  const listings = await listingsService.getMapListings(bbox, parseSearchFiltersFrom(params));
  return Response.json(toListingFeatureCollection(listings), {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}
