/**
 * Generates the app icons from the logo mark. Run with `npm run icons` after
 * changing the mark; the outputs are committed.
 *
 * The geometry mirrors `src/components/brand/logo-mark.tsx`. Ring opacity is
 * raised here because icons are viewed far smaller than the in-app mark.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const NIGHT = "#060a13";
const SAND = "#d9b36c";
const TEAL = "#3fb8af";

/** The mark is drawn in a 48-unit box; its visual centre sits at (24, 25.5). */
const MARK_BOX = 48;
const MARK_CENTER = { x: 24, y: 25.5 };

/**
 * @param {object} options
 * @param {number} options.size      Canvas size in pixels.
 * @param {number} options.markScale Share of the canvas the mark's box fills.
 * @param {number} options.radius    Corner radius as a share of the canvas.
 */
function iconSvg({ size, markScale, radius }) {
  const scale = (size * markScale) / MARK_BOX;
  const dx = size / 2 - MARK_CENTER.x * scale;
  const dy = size / 2 - MARK_CENTER.y * scale;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${size * radius}" fill="${NIGHT}"/>
  <g transform="translate(${dx} ${dy}) scale(${scale})" fill="none">
    <circle cx="24" cy="29" r="18" stroke="${SAND}" stroke-opacity="0.38" stroke-width="1.25"/>
    <circle cx="24" cy="29" r="11" stroke="${SAND}" stroke-opacity="0.62" stroke-width="1.25"/>
    <path fill="${SAND}" d="M24 4l1.2 11h1.5l.6 8h1.8l.8 11H18.1l.8-11h1.8l.6-8h1.5L24 4z"/>
    <circle cx="36" cy="19" r="2.2" fill="${TEAL}"/>
  </g>
</svg>
`;
}

const pngIcons = [
  // "any": shown as drawn, so the corners are rounded here.
  { file: "public/icons/icon-192.png", size: 192, markScale: 0.74, radius: 0.22 },
  { file: "public/icons/icon-512.png", size: 512, markScale: 0.74, radius: 0.22 },
  // "maskable": full bleed; the mark stays inside the central 80% safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, markScale: 0.62, radius: 0 },
  // iOS applies its own mask and does not support transparency.
  { file: "src/app/apple-icon.png", size: 180, markScale: 0.7, radius: 0 },
];

for (const { file, ...options } of pngIcons) {
  const target = path.join(root, file);
  await mkdir(path.dirname(target), { recursive: true });
  await sharp(Buffer.from(iconSvg(options))).png().toFile(target);
  console.log(`wrote ${file}`);
}

// Browser tab icon, picked up by the `icon` file convention.
const favicon = "src/app/icon.svg";
await writeFile(path.join(root, favicon), iconSvg({ size: 48, markScale: 0.82, radius: 0.22 }));
console.log(`wrote ${favicon}`);
