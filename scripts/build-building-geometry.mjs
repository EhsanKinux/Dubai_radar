/**
 * Gives each sample building a real footprint and height, taken from the
 * OpenStreetMap city data, so apartments can be placed on its facades and
 * their view cones drawn from the right floor (docs/DECISIONS.md, ADR-014).
 *
 *   npm run data:city   (runs this after fetching the city data)
 *
 * For each sample building it picks the tallest OSM building or building part
 * that contains the building's point, or whose centre is within
 * MATCH_METRES of it, so a tower wins over its podium.
 *
 * Output: src/features/listings/data/sample-building-geometry.json
 * Footprints are © OpenStreetMap contributors (ODbL).
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MATCH_METRES = 45;
const root = process.cwd();
const cityFile = path.join(root, "public", "data", "city", "osm-city.json");
const sampleFile = path.join(root, "src", "features", "listings", "data", "sample-listings.ts");
const outputFile = path.join(root, "src", "features", "listings", "data", "sample-building-geometry.json");

const toRadians = (degrees) => (degrees * Math.PI) / 180;

function distanceMetres([lng1, lat1], [lng2, lat2]) {
  const x = toRadians(lng2 - lng1) * Math.cos(toRadians((lat1 + lat2) / 2));
  const y = toRadians(lat2 - lat1);
  return Math.hypot(x, y) * 6_371_008.8;
}

function pairs(flat) {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
  // Closed OSM ways repeat the first point at the end; drop it.
  const [first, last] = [points[0], points.at(-1)];
  if (first[0] === last[0] && first[1] === last[1]) points.pop();
  return points;
}

function centroid(points) {
  const sum = points.reduce(([x, y], [px, py]) => [x + px, y + py], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

function contains(points, [x, y]) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

async function main() {
  const city = JSON.parse(await readFile(cityFile, "utf8"));
  const { sampleBuildings } = await import(pathToFileURL(sampleFile).href);

  const footprints = city.buildings.map((building) => {
    const points = pairs(building.ring);
    return { points, centre: centroid(points), height: building.height, minHeight: building.minHeight };
  });

  const output = {};
  for (const building of sampleBuildings) {
    const candidates = footprints.filter(
      (footprint) =>
        contains(footprint.points, building.location) ||
        distanceMetres(footprint.centre, building.location) <= MATCH_METRES,
    );
    const tallest = candidates.sort((a, b) => b.height - a.height)[0];
    if (!tallest) {
      console.warn(`No footprint found for ${building.id}`);
      continue;
    }
    output[building.id] = {
      footprint: tallest.points,
      heightMetres: tallest.height,
    };
  }

  await writeFile(outputFile, `${JSON.stringify(output, null, 1)}\n`);
  console.log(
    `Wrote geometry for ${Object.keys(output).length} of ${sampleBuildings.length} buildings → ` +
      path.relative(root, outputFile),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
