import type { Block } from "./site";

/** The three lights of the founder's pictures. */
export const moodNames = ["day", "sunset", "night"] as const;
export type MoodName = (typeof moodNames)[number];

/** What a plain drag does. Two fingers and the right mouse button always turn. */
export const dragModes = ["move", "turn"] as const;
export type DragMode = (typeof dragModes)[number];

/** A place to look from: metres east, up and north. */
export interface Viewpoint {
  from: [east: number, up: number, north: number];
  to: [east: number, up: number, north: number];
}

/** Where the founder's pictures were taken from, as near as can be worked out. */
export const viewpointNames = ["island", "beach", "tower", "marina", "district"] as const;
export type ViewpointName = (typeof viewpointNames)[number];

export const viewpoints: Record<ViewpointName, Viewpoint> = {
  island: { from: [-430, 690, 1290], to: [40, 20, 60] },
  beach: { from: [48, 196, -528], to: [420, 22, -392] },
  tower: { from: [340, 214, 66], to: [404, 36, -300] },
  marina: { from: [-690, 178, -330], to: [-190, 34, -10] },
  district: { from: [-1120, 800, -760], to: [330, 0, -190] },
};

/** Close to one building, from the south-west and above its roof. */
export function closeUp({ ring, top }: Pick<Block, "ring" | "top">): Viewpoint {
  const x = ring.reduce((sum, point) => sum + point[0], 0) / ring.length;
  const y = ring.reduce((sum, point) => sum + point[1], 0) / ring.length;
  const away = 150 + top * 0.95;
  return { from: [x - away * 0.8, top * 0.8 + 110, y - away * 0.75], to: [x, top * 0.45, y] };
}
