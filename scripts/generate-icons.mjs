/**
 * Generates the app icons and the iPhone and iPad launch pictures from the
 * logo mark. Run with `npm run icons` after changing the mark or the splash
 * screen; the outputs are committed.
 *
 * The geometry mirrors `src/shared/brand/logo-mark.tsx`. Ring opacity is
 * raised here because icons are viewed far smaller than the in-app mark.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const NIGHT = "#060a13";
const NIGHT_RAISED = "#0d1422";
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

/** The mark alone, in one colour: Android tints it to match the wallpaper. */
function monochromeSvg({ size, markScale }) {
  return iconSvg({ size, markScale, radius: 0 })
    .replace(/<rect [^>]*\/>/, "")
    .replaceAll(SAND, "#ffffff")
    .replaceAll(TEAL, "#ffffff");
}

/** The app's own tab icons (Lucide, drawn in a 24-unit box) on the night disc. */
const shortcutPaths = {
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  map: '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/>',
  saved:
    '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
};

function shortcutSvg(name, size) {
  const scale = (size * 0.46) / 24;
  const offset = (size - 24 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${NIGHT}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${SAND}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shortcutPaths[name]}</g>
</svg>
`;
}

const pngIcons = [
  // "any": shown as drawn, so the corners are rounded here.
  { file: "public/icons/icon-192.png", size: 192, markScale: 0.74, radius: 0.22 },
  { file: "public/icons/icon-512.png", size: 512, markScale: 0.74, radius: 0.22 },
  // "maskable": full bleed; the mark stays inside the central 80% safe zone.
  { file: "public/icons/icon-maskable-192.png", size: 192, markScale: 0.62, radius: 0 },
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

const write = async (file, svg, options = {}) => {
  await sharp(Buffer.from(svg)).png(options).toFile(path.join(root, file));
  console.log(`wrote ${file}`);
};

await write("public/icons/icon-monochrome-512.png", monochromeSvg({ size: 512, markScale: 0.62 }));
for (const name of Object.keys(shortcutPaths)) {
  await write(`public/icons/shortcut-${name}.png`, shortcutSvg(name, 192));
}

/* ---------------------------------------------------------------------------
   Launch pictures
   iPhones and iPads show a picture of exactly their screen size between the
   tap on the icon and the first paint, and a blank screen if there is none.
   The boot script names the right one (`src/shared/lib/boot-script.ts`).
--------------------------------------------------------------------------- */

/**
 * Screens in points, portrait: width, height, pixels per point, and the height
 * of the status bar above the page. A new size goes here; without its picture
 * that device opens as it did before, through a blank screen.
 */
const phones = [
  [375, 667, 2, 20], // SE (2nd, 3rd), 8
  [414, 736, 3, 20], // 8 Plus
  [375, 812, 3, 47], // X, XS, 11 Pro, 12 mini, 13 mini
  [414, 896, 2, 48], // XR, 11
  [414, 896, 3, 44], // XS Max, 11 Pro Max
  [390, 844, 3, 47], // 12 to 14, 16e, 17e
  [428, 926, 3, 47], // 12 and 13 Pro Max, 14 Plus
  [393, 852, 3, 59], // 14 Pro, 15, 15 Pro, 16
  [430, 932, 3, 59], // 14 and 15 Pro Max, 15 and 16 Plus
  [402, 874, 3, 62], // 16 Pro, 17, 17 Pro, 18 Pro
  [420, 912, 3, 68], // Air
  [440, 956, 3, 62], // 16, 17 and 18 Pro Max
  [466, 678, 3, 54], // Duo, closed
  [626, 890, 3, 54], // Duo, open
];
const tablets = [
  [744, 1133, 2, 24], // mini
  [768, 1024, 2, 20], // 9.7 inch, mini 5
  [810, 1080, 2, 20], // 10.2 inch
  [820, 1180, 2, 24], // iPad, Air 11 inch
  [834, 1112, 2, 20], // Air 3
  [834, 1194, 2, 24], // Pro 11 inch
  [834, 1210, 2, 24], // Pro 11 inch, from 2024
  [1024, 1366, 2, 24], // Pro 12.9 inch, Air 13 inch
  [1032, 1376, 2, 24], // Pro 13 inch, from 2024
];

/**
 * The still parts of `features/splash/components/splash-screen.tsx`, where they
 * stand on that screen, so that the splash goes on from the picture. The sweep
 * and the name come in with the page itself.
 */
function launchSvg(width, height, scale, statusBar) {
  // Emblem 240, gap 36, name and coordinates 80, padding below 64: centred.
  const x = width / 2;
  const y = Math.round((statusBar + (height - statusBar) / 2 - 90) * scale) / scale;
  const skylineWidth = Math.min(width, 768);
  const skylineScale = skylineWidth / 400;
  const ring = (r, opacity) =>
    `<circle cx="${x}" cy="${y}" r="${r}" stroke="${SAND}" stroke-opacity="${opacity}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}" fill="none">
  <rect width="${width}" height="${height}" fill="${NIGHT}"/>
  <g transform="translate(${(width - skylineWidth) / 2} ${height - 140 * skylineScale}) scale(${skylineScale})" fill="${NIGHT_RAISED}">
    <path d="M0 104h20v36H0zM23 86h14v54H23zM61 94h18v46H61zM83 78h12v62H83zM130 98h20v42h-20zM155 88h14v52h-14zM213 82h16v58h-16zM233 100h22v40h-22zM279 92h14v48h-14zM317 102h20v38h-20zM391 114h9v26h-9z"/>
    <path d="M41 140V72l8-12 8 12v68zM99 140V62l12-18v96zM115 140V74l10-16v82zM177 140l2-44h4l1-26h3l1-26h2l2-38 2 38h2l1 26h3l1 26h4l2 44zM259 140V76l8-9 8 9v64zM297 140l4-82h12l-2 82zM350 140V40h2v14c22 22 34 50 36 86z"/>
  </g>
  ${ring(118, 0.16)}${ring(82, 0.2)}${ring(46, 0.26)}
  <path d="M${x} ${y - 118}v236M${x - 118} ${y}h236" stroke="${SAND}" stroke-opacity="0.1"/>
  <circle cx="${x}" cy="${y}" r="40.5" fill="${NIGHT}" stroke="${SAND}" stroke-opacity="0.25"/>
  <g transform="translate(${x - 24} ${y - 24})">
    <circle cx="24" cy="29" r="18" stroke="${SAND}" stroke-opacity="0.28" stroke-width="1.25"/>
    <circle cx="24" cy="29" r="11" stroke="${SAND}" stroke-opacity="0.5" stroke-width="1.25"/>
    <path fill="${SAND}" d="M24 4l1.2 11h1.5l.6 8h1.8l.8 11H18.1l.8-11h1.8l.6-8h1.5L24 4z"/>
    <circle cx="36" cy="19" r="2" fill="${TEAL}"/>
  </g>
</svg>
`;
}

const launchDir = "public/launch";
await rm(path.join(root, launchDir), { recursive: true, force: true });
await mkdir(path.join(root, launchDir), { recursive: true });
const screens = [
  ...phones,
  ...tablets,
  ...tablets.map(([width, height, scale, statusBar]) => [height, width, scale, statusBar]),
];
for (const [width, height, scale, statusBar] of screens) {
  // Few colours: a palette keeps each picture to a few kilobytes.
  await write(
    `${launchDir}/${width * scale}x${height * scale}.png`,
    launchSvg(width, height, scale, statusBar),
    { palette: true, colours: 64, effort: 10 },
  );
}

// Browser tab icon, picked up by the `icon` file convention.
const favicon = "src/app/icon.svg";
await writeFile(path.join(root, favicon), iconSvg({ size: 48, markScale: 0.82, radius: 0.22 }));
console.log(`wrote ${favicon}`);
