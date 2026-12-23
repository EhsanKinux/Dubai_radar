import type { NextRequest } from "next/server";

import * as catalogue from "@/entities/catalogue/services/catalogue-service";

/**
 * GET /api/search/suggest?q=&places=1
 *
 * Suggestions while typing: communities, buildings, projects and developers
 * by any of their names (backend BE-031). With `places`, what the map can go
 * to instead: metro stops, malls and schools too (BE-034). Short queries answer an empty list.
 */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return Response.json([]);
  return Response.json(await catalogue.suggest(q, request.nextUrl.searchParams.has("places")), { headers: { "Cache-Control": "public, max-age=60" } });
}
