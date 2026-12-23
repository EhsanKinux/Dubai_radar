/**
 * The still part of Home's map of prices: the sea and larger waters, and the
 * outlines of the communities. `src/features/home/lib/price-map.ts` lays the
 * prices over it, in the same units: 10 metres, north up.
 */
import { readFile } from "node:fs/promises";

const ORIGIN = [55.25, 25.1];
const UNITS_PER_LNG = 11_132 * Math.cos((25.1 * Math.PI) / 180);
const UNITS_PER_LAT = 11_080;
/** What either layout can show, with a margin: west, north, east, south. */
const [WEST, NORTH, EAST, SOUTH] = [-3000, -3000, 2700, 2200];

/** Smaller waters, islands and communities (square units) are left out. */
const SMALLEST = { water: 700, island: 200, community: 1500 };
/** Bends smaller than this (units) are left out. */
const DETAIL = { water: 2, community: 6 };

const place = ([lng, lat]) => [(lng - ORIGIN[0]) * UNITS_PER_LNG, -(lat - ORIGIN[1]) * UNITS_PER_LAT];
const shown = (ring) => ring.some(([x, y]) => x > WEST && x < EAST && y > NORTH && y < SOUTH);
const outlines = (shape) => (shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates);

const sizeOf = (ring) =>
  Math.abs(
    ring.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = ring[(i + 1) % ring.length];
      return sum + x * nextY - nextX * y;
    }, 0),
  ) / 2;

/** The World's 300 islands would be crumbs at this size. */
const isTheWorld = (ring) => {
  const [x, y] = ring[0];
  return sizeOf(ring) < 4000 && x > -1400 && x < -330 && y > -1950 && y < -850;
};

/** Leaves out the points that bend a line by less than `detail` (Douglas and Peucker). */
function simplerLine(line, detail) {
  if (line.length < 3) return line;
  const [from, to] = [line[0], line.at(-1)];
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  let farthest = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const far = Math.abs(dx * (from[1] - line[i][1]) - (from[0] - line[i][0]) * dy) / length;
    if (far > farthest) [farthest, at] = [far, i];
  }
  if (farthest <= detail) return [from, to];
  return [...simplerLine(line.slice(0, at + 1), detail).slice(0, -1), ...simplerLine(line.slice(at), detail)];
}

/** A ring is two lines: from its first point to the one farthest from it, and back. */
function simplerRing(ring, detail) {
  const points = ring.slice(0, -1);
  if (points.length < 4) return points;
  const far = points.map(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1]));
  const turn = far.indexOf(Math.max(...far));
  return [
    ...simplerLine(points.slice(0, turn + 1), detail).slice(0, -1),
    ...simplerLine([...points.slice(turn), points[0]], detail).slice(0, -1),
  ];
}

/** Whole units, each point from the one before: the shortest way to write it down. */
function pathOf(ring) {
  const points = ring.map((point) => point.map(Math.round));
  let [x, y] = points[0];
  let path = `M${x} ${y}l`;
  for (const [nextX, nextY] of points.slice(1)) {
    const [right, down] = [nextX - x, nextY - y];
    if (!right && !down) continue;
    path += `${/\d$/.test(path) && right >= 0 ? " " : ""}${right}${down < 0 ? "" : " "}${down}`;
    [x, y] = [nextX, nextY];
  }
  return `${path}z`;
}

const draw = (rings, detail) =>
  rings
    .map((ring) => simplerRing(ring, detail))
    .filter((ring) => ring.length > 2)
    .map(pathOf)
    .join("");

export async function priceMap(folder) {
  const [water, communities] = await Promise.all(
    ["water.json", "communities.json"].map(async (file) =>
      JSON.parse(await readFile(new URL(file, folder), "utf8")),
    ),
  );
  const seas = outlines(water).flatMap(([outer, ...islands]) => {
    const shore = outer.map(place);
    if (sizeOf(shore) < SMALLEST.water || !shown(shore)) return [];
    const kept = islands
      .map((ring) => ring.map(place))
      .filter((ring) => sizeOf(ring) > SMALLEST.island && shown(ring) && !isTheWorld(ring));
    return [shore, ...kept];
  });
  const borders = communities
    .flatMap(outlines)
    .map(([outer]) => outer.map(place))
    .filter((ring) => sizeOf(ring) > SMALLEST.community && shown(ring));

  const still = 'vector-effect="non-scaling-stroke"';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${WEST} ${NORTH} ${EAST - WEST} ${SOUTH - NORTH}">` +
    `<path id="communities" ${still} d="${draw(borders, DETAIL.community)}"/>` +
    `<path id="sea" ${still} fill-rule="evenodd" d="${draw(seas, DETAIL.water)}"/></svg>`
  );
}
