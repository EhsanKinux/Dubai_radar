import type { BuildingModel, ModelShape } from "@/shared/api/generated/model";
import { cleanRing, type Point } from "@/shared/three/geometry";

/** One floor of one shape: a slice of it between two heights. */
export interface Slice {
  /** The building's floor it belongs to; the crown counts with the top floor. */
  floor: number;
  bottom: number;
  top: number;
}

export interface Tier {
  ring: Point[];
  slices: Slice[];
  /** The roof above the last slice, if it narrows to a point. */
  roof?: { kind: "dome" | "pyramid"; bottom: number; height: number };
  top: number;
}

export interface Storeys {
  floors: number;
  metres: number;
  height: number;
  tiers: Tier[];
  /** Outlines without a recorded height, drawn as flat pads. */
  pads: Point[][];
  /** Farthest corner from the middle, metres. */
  radius: number;
}

/** Slices thinner than this join the one below. */
const MIN_SLICE = 0.6;

function slicesOf(shape: ModelShape, eaves: number, storey: number, floors: number): Slice[] {
  const slices: Slice[] = [];
  let bottom = shape.base;
  while (bottom < eaves - 0.01) {
    const floor = Math.floor(bottom / storey + 1e-6) + 1;
    let top = Math.min(eaves, floor * storey);
    if (eaves - top < MIN_SLICE) top = eaves;
    slices.push({ floor: Math.min(floor, floors), bottom, top });
    bottom = top;
  }
  return slices;
}

/** Cuts a building's shapes into floors, or null without a known height. */
export function toStoreys(model: BuildingModel): Storeys | null {
  const { floors, floorMetres, heightMetres } = model;
  if (!floors || !floorMetres || !heightMetres) return null;
  const tiers: Tier[] = [];
  const pads: Point[][] = [];
  let radius = 1;
  for (const shape of model.shapes) {
    const ring = cleanRing(shape.outline);
    if (ring.length < 3) continue;
    for (const [x, y] of ring) radius = Math.max(radius, Math.hypot(x, y));
    if (shape.top == null) {
      pads.push(ring);
      continue;
    }
    const height = shape.roof ? (shape.roofHeight ?? 0) : 0;
    const eaves = shape.top - height;
    tiers.push({
      ring,
      slices: slicesOf(shape, eaves, floorMetres, floors),
      roof: height > 0 ? { kind: shape.roof === "dome" ? "dome" : "pyramid", bottom: eaves, height } : undefined,
      top: shape.top,
    });
  }
  return tiers.length > 0 ? { floors, metres: floorMetres, height: heightMetres, tiers, pads, radius } : null;
}

/**
 * A building without a known height (ADR-024): its outline on the ground, or
 * only its place when no outline is recorded either. Never a guessed height.
 */
export function toOutline(model: BuildingModel): Storeys {
  const pads = model.shapes.map((shape) => cleanRing(shape.outline)).filter((ring) => ring.length >= 3);
  const radius = Math.max(8, ...pads.flat().map(([x, y]) => Math.hypot(x, y)));
  return { floors: 0, metres: 0, height: 0, tiers: [], pads, radius };
}

/** Ground to the eye of someone standing on a floor, as the views take it. */
export const eyeHeight = (storeys: Storeys, floor: number) => (floor - 1) * storeys.metres + 1.5;

