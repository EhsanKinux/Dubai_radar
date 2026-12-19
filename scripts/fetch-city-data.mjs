/**
 * Builds the keyless 3D city dataset (docs/DECISIONS.md, ADR-012) from
 * OpenStreetMap: building footprints with heights for the strip from Dubai
 * Marina to Downtown. The ground comes from satellite imagery (ADR-013).
 *
 *   npm run data:city
 *
 * Output: public/data/city/osm-city.json, a compact JSON the Cesium "osm"
 * provider reads. The data is © OpenStreetMap contributors under the ODbL;
 * keep the attribution wherever it is shown, and re-run this script rather
 * than editing the file by hand.
 *
 * Runs with `--use-env-proxy` so it also works behind an HTTP proxy.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "dubai-radar/0.1 (city data build)";

/** south, west, north, east. Keep in step with `cityExtent` in src/features/map/config. */
const BBOX = [25.06, 55.1, 25.24, 55.3];

/** Buildings lower than this are left out: they add bytes, not skyline. */
const MIN_HEIGHT_METRES = 12;
/** Height of one storey when only `building:levels` is tagged. */
const METRES_PER_LEVEL = 3.2;
/** ~1 m precision is plenty for footprints seen from the air. */
const DECIMALS = 5;

const OUTPUT = path.join(process.cwd(), "public", "data", "city", "osm-city.json");

async function overpass(query, attempts = 4) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": USER_AGENT },
      body: new URLSearchParams({ data: query }),
    });
    if (response.ok) return (await response.json()).elements;
    // The public server sheds load with 429/502/504; wait and try again.
    if (attempt >= attempts) throw new Error(`Overpass answered ${response.status}`);
    const waitSeconds = 15 * attempt;
    console.log(`Overpass answered ${response.status}; retrying in ${waitSeconds}s…`);
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
  }
}

const round = (value) => Number(value.toFixed(DECIMALS));

/** A way's geometry as a flat [lng, lat, lng, lat, ...] array. */
function flatten(geometry) {
  return geometry.flatMap(({ lon, lat }) => [round(lon), round(lat)]);
}

function parseMetres(value) {
  if (value === undefined) return NaN;
  // "120", "120 m", "120m"; feet are rare in Dubai and skipped.
  const match = /^\s*([\d.]+)\s*m?\s*$/.exec(value);
  return match ? Number(match[1]) : NaN;
}

function heightOf(tags) {
  const height = parseMetres(tags.height);
  if (!Number.isNaN(height)) return height;
  const levels = Number(tags["building:levels"]);
  return Number.isNaN(levels) ? NaN : levels * METRES_PER_LEVEL;
}

function minHeightOf(tags) {
  const minHeight = parseMetres(tags.min_height);
  if (!Number.isNaN(minHeight)) return minHeight;
  const minLevel = Number(tags["building:min_level"]);
  return Number.isNaN(minLevel) ? 0 : minLevel * METRES_PER_LEVEL;
}

function centroid(flat) {
  let x = 0;
  let y = 0;
  const count = flat.length / 2;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    y += flat[i + 1];
  }
  return [x / count, y / count];
}

function contains(flat, [x, y]) {
  let inside = false;
  for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [flat[i], flat[i + 1], flat[j], flat[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function boundsOf(flat) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < flat.length; i += 2) {
    box[0] = Math.min(box[0], flat[i]);
    box[1] = Math.min(box[1], flat[i + 1]);
    box[2] = Math.max(box[2], flat[i]);
    box[3] = Math.max(box[3], flat[i + 1]);
  }
  return box;
}

async function main() {
  const bbox = `(${BBOX.join(",")})`;

  console.log("Fetching buildings…");
  const buildingWays = await overpass(
    `[out:json][timeout:180];(way["building"]["building:levels"]${bbox};way["building"]["height"]${bbox};way["building:part"]${bbox};);out tags geom;`,
  );

  const parts = [];
  const outlines = [];
  for (const way of buildingWays) {
    const tags = way.tags ?? {};
    if (!way.geometry || way.geometry.length < 4) continue;
    const height = heightOf(tags);
    if (Number.isNaN(height) || height < MIN_HEIGHT_METRES) continue;
    const ring = flatten(way.geometry);
    const entry = {
      id: way.id,
      name: tags.name ?? tags["name:en"],
      height: Math.round(height),
      minHeight: Math.round(minHeightOf(tags)),
      ring,
    };
    (tags["building:part"] ? parts : outlines).push(entry);
  }

  // OSM's 3D convention: an outline that has parts is drawn by its parts.
  const partCentroids = parts.map((part) => centroid(part.ring));
  const keptOutlines = outlines.filter((outline) => {
    const [w, s, e, n] = boundsOf(outline.ring);
    return !partCentroids.some(
      ([x, y]) => x >= w && x <= e && y >= s && y <= n && contains(outline.ring, [x, y]),
    );
  });

  const buildings = [...keptOutlines, ...parts].map(({ id, name, height, minHeight, ring }) =>
    name ? { id, name, height, minHeight, ring } : { id, height, minHeight, ring },
  );

  const output = {
    attribution: "© OpenStreetMap contributors (ODbL)",
    generatedAt: new Date().toISOString(),
    bbox: [BBOX[1], BBOX[0], BBOX[3], BBOX[2]],
    buildings,
  };

  await mkdir(path.dirname(OUTPUT), { recursive: true });
  const json = JSON.stringify(output);
  await writeFile(OUTPUT, json);
  console.log(
    `Wrote ${buildings.length} buildings (${keptOutlines.length} outlines, ${parts.length} parts), ` +
      `${(json.length / 1024).toFixed(0)} KiB → ${path.relative(process.cwd(), OUTPUT)}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
