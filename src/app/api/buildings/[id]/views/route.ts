import { outerRings } from "@/entities/catalogue/lib/format";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { getSessionToken } from "@/entities/session/server/session";

/**
 * GET /api/buildings/:id/views
 *
 * A building's calculated views and outline, for the map's bottom sheet and
 * cones. Building pages are for members (BE-023), so this needs a session:
 * 401 without one, 404 for an unknown building.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) return Response.json({ error: "signed-out" }, { status: 401 });
  const building = await catalogue.getBuilding(id, token);
  if (building === "signed-out") return Response.json({ error: "signed-out" }, { status: 401 });
  if (!building) return Response.json({ error: "not-found" }, { status: 404 });
  const [outline] = outerRings(building.footprint as { type?: string; coordinates?: unknown } | null);
  return Response.json(
    { views: building.views ?? null, outline: outline ?? null, heightMetres: building.heightMetres ?? null },
    { headers: { "Cache-Control": "private, max-age=300" } },
  );
}
