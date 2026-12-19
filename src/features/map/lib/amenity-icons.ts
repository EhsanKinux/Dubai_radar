import type { AmenityCategory } from "../types";
import type { MapPalette } from "./map-palette";

/**
 * Icon outlines for amenity markers, from Lucide (ISC licence): train-front,
 * graduation-cap, hospital, utensils, shopping-bag. Copied as path data so
 * they can be drawn into map images without rendering React.
 */
const iconPaths: Record<AmenityCategory, string[]> = {
  metro: [
    "M8 3.1V7a4 4 0 0 0 8 0V3.1",
    "m9 15-1-1",
    "m15 15 1-1",
    "M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z",
    "m8 19-2 3",
    "m16 19 2 3",
  ],
  school: [
    "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
    "M22 10v6",
    "M6 12.5V16a6 3 0 0 0 12 0v-3.5",
  ],
  hospital: [
    "M12 7v4",
    "M14 21v-3a2 2 0 0 0-4 0v3",
    "M14 9h-4",
    "M18 11h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2",
    "M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16",
  ],
  restaurant: [
    "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2",
    "M7 2v20",
    "M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7",
  ],
  mall: [
    "M16 10a4 4 0 0 1-8 0",
    "M3.103 6.034h17.794",
    "M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z",
  ],
};

/** Drawn at 2x for sharp icons on high-density screens. */
export const AMENITY_ICON_PIXEL_RATIO = 2;
const SIZE = 30 * AMENITY_ICON_PIXEL_RATIO;

/** A round badge with the category's icon, as pixels for `map.addImage`. */
export function drawAmenityIcon(category: AmenityCategory, palette: MapPalette): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");

  const radius = SIZE / 2 - 3;
  context.beginPath();
  context.arc(SIZE / 2, SIZE / 2, radius, 0, Math.PI * 2);
  context.fillStyle = palette.background;
  context.fill();
  context.lineWidth = 2.5;
  context.strokeStyle = palette.signal;
  context.stroke();

  // Lucide icons are drawn on a 24-unit grid; scale to ~55% of the badge.
  const scale = (SIZE * 0.55) / 24;
  context.translate(SIZE / 2 - 12 * scale, SIZE / 2 - 12 * scale);
  context.scale(scale, scale);
  context.lineWidth = 2;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = palette.signal;
  for (const path of iconPaths[category]) context.stroke(new Path2D(path));

  return context.getImageData(0, 0, SIZE, SIZE);
}
