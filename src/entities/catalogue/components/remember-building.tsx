import type { BuildingDetail } from "@/shared/api/generated/model";

import * as catalogue from "../services/catalogue-service";
import { KeepRecent } from "./keep-recent";

/**
 * On a building's pages: keeps it for "Where you left off" on Home, with its
 * shapes, so that the small drawing needs no request later and stands there
 * without a connection too. Put it in a <Suspense>: the page does not wait.
 */
export async function RememberBuilding({ building }: { building: BuildingDetail }) {
  const { id, name, areaName, floors = null } = building;
  const drawn = await catalogue.getBuildingShapes([id]);
  return <KeepRecent building={{ id, name, areaName, floors, shapes: drawn.get(id)?.shapes ?? [] }} />;
}
