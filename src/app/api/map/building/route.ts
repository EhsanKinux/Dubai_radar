import type { NextRequest } from "next/server";

import * as catalogue from "@/entities/catalogue/services/catalogue-service";

/**
 * GET /api/map/building?id=slug
 * GET /api/map/building?lng=&lat=
 *
 * The building a link names, or the one standing where the map was tapped
 * (backend BE-034). `null` when no building we know a name for is there.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = params.get("id")?.slice(0, 200) || undefined;
  const [lng, lat] = [params.get("lng"), params.get("lat")].map((value) => (value ? Number(value) : NaN));
  if (!id && !(Number.isFinite(lng) && Number.isFinite(lat))) {
    return Response.json({ error: "Pass id, or lng and lat" }, { status: 400 });
  }
  return Response.json(await catalogue.getMapBuilding(id ? { id } : { lng, lat }), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
