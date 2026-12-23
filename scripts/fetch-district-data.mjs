/**
 * Builds the recorded part of the Creek Harbour model (docs/DECISIONS.md,
 * ADR-023) from OpenStreetMap: shoreline, canal, roads, paths, piers, parks
 * and buildings, in metres from the middle of the island.
 *
 *   npm run data:district
 *
 * Output: src/features/district3d/data/creek-harbour.json. The data is
 * © OpenStreetMap contributors under the ODbL; keep the attribution wherever
 * it is shown, and re-run this script rather than editing the file by hand.
 * What OpenStreetMap lacks is drawn from `data/artwork.ts`, never from here.
 *
 * Runs with `--use-env-proxy` so it also works behind an HTTP proxy.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://api.openstreetmap.org/api/0.6/map.json";
const USER_AGENT = "osm-district-build/1.0";

/** Read in strips: the API answers with at most 50,000 nodes at a time. */
const LNG = [55.328, 55.34, 55.352, 55.368];
const LAT = [25.189, 25.2185];

const ORIGIN = [55.3452, 25.2058];
/** The drawn extent in metres: west, south, east, north. */
const BOX = [-1700, -1840, 2250, 1380];
/** Height of one storey when only the number of floors is recorded (as BE-032). */
const METRES_PER_LEVEL = 3.3;
/** Sheds and guard huts smaller than this (square metres) are left out. */
const MIN_AREA = 90;
/** Footpaths are drawn only this near the island, in metres. */
const PATH_REACH = 900;

const OUTPUT = path.join(process.cwd(), "src", "features", "district3d", "data", "creek-harbour.json");

const round = (value) => Math.round(value * 10) / 10;
const kx = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);
const ky = 110_574;

async function read(west, east) {
  const url = `${API}?bbox=${west},${LAT[0]},${east},${LAT[1]}`;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(60_000),
    }).catch((error) => ({ ok: false, status: String(error) }));
    if (response.ok) return (await response.json()).elements;
    if (attempt >= 3) throw new Error(`OpenStreetMap answered ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, 4_000 * attempt));
  }
}

const elements = new Map();
const strips = await Promise.all(LNG.slice(1).map((east, i) => read(LNG[i], east)));
for (const element of strips.flat()) elements.set(element.type[0] + element.id, element);

const pointsOf = (way) =>
  (way.nodes ?? []).flatMap((id) => {
    const node = elements.get(`n${id}`);
    return node ? [[(node.lon - ORIGIN[0]) * kx, (node.lat - ORIGIN[1]) * ky]] : [];
  });
const rounded = (points) => points.map(([x, y]) => [round(x), round(y)]);
const isClosed = (way) => way.nodes?.length > 3 && way.nodes[0] === way.nodes.at(-1);
const ringOf = (way) => rounded(pointsOf(way).slice(0, -1));
const inBox = ([x, y]) => x >= BOX[0] && x <= BOX[2] && y >= BOX[1] && y <= BOX[3];
const touchesBox = (points) => points.some(inBox);

function contains(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function area(ring) {
  return Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)) / 2;
}

const middle = (ring) => [0, 1].map((axis) => ring.reduce((sum, point) => sum + point[axis], 0) / ring.length);

/** Joins ways end to end into lines as long as possible, keeping their direction. */
function joinWays(ways) {
  const lines = ways.map((way) => [...way.nodes]);
  for (let joined = true; joined; ) {
    joined = false;
    for (const line of lines) {
      const next = lines.findIndex((other) => other !== line && other[0] === line.at(-1));
      if (next === -1) continue;
      line.push(...lines[next].slice(1));
      lines.splice(next, 1);
      joined = true;
      break;
    }
  }
  return lines.map((nodes) => pointsOf({ nodes }));
}

/** The parts of a line inside the box, each cut exactly at the edge. */
function clipLine(line) {
  const parts = [];
  let current = null;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const d = [b[0] - a[0], b[1] - a[1]];
    let [from, to] = [0, 1];
    for (const [p, q] of [
      [-d[0], a[0] - BOX[0]],
      [d[0], BOX[2] - a[0]],
      [-d[1], a[1] - BOX[1]],
      [d[1], BOX[3] - a[1]],
    ]) {
      if (p === 0) {
        if (q < 0) from = 2;
      } else if (p < 0) from = Math.max(from, q / p);
      else to = Math.min(to, q / p);
    }
    if (from >= to) {
      if (current) parts.push(current);
      current = null;
      continue;
    }
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t];
    current ??= [at(from)];
    current.push(at(to));
    if (to < 1) {
      parts.push(current);
      current = null;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/** Metres clockwise along the edge of the box from its north-west corner. */
function along([x, y]) {
  const [w, s, e, n] = BOX;
  const near = (a, b) => Math.abs(a - b) < 0.01;
  if (near(y, n)) return x - w;
  if (near(x, e)) return e - w + (n - y);
  if (near(y, s)) return e - w + (n - s) + (e - x);
  return 2 * (e - w) + (n - s) + (y - s);
}

/**
 * The sea inside the box. A coastline has land on its left, so walking it and
 * then the edge of the box clockwise keeps the water on the right.
 */
function seaRings(lines) {
  const [w, s, e, n] = BOX;
  const around = 2 * (e - w + n - s);
  const corners = [[w, n], [e, n], [e, s], [w, s]].map((point) => ({ point, at: along(point) }));
  const parts = lines.flatMap(clipLine).filter((part) => part.length > 1);
  const rings = [];
  const left = new Set(parts);
  while (left.size > 0) {
    const [first] = left;
    const ring = [];
    let part = first;
    do {
      left.delete(part);
      ring.push(...part);
      const from = along(part.at(-1));
      const ahead = (at) => (at - from + around) % around;
      const next = parts.reduce((best, item) => (ahead(along(item[0])) < ahead(along(best[0])) ? item : best));
      const until = ahead(along(next[0]));
      ring.push(
        ...corners
          .filter((corner) => ahead(corner.at) < until)
          .sort((a, b) => ahead(a.at) - ahead(b.at))
          .map((corner) => corner.point),
      );
      part = next;
    } while (part !== first && left.has(part));
    rings.push(rounded(ring));
  }
  return rings;
}

const metres = (value) => {
  const match = /^\s*([\d.]+)\s*m?\s*$/.exec(value ?? "");
  return match ? Number(match[1]) : null;
};

const ways = [...elements.values()].filter((element) => element.type === "way" && element.tags);
const areas = (test) => ways.filter((way) => isClosed(way) && test(way.tags)).map(ringOf).filter(touchesBox);

const sea = seaRings(joinWays(ways.filter((way) => way.tags.natural === "coastline")));

const buildings = [];
const outlines = [];
for (const way of ways) {
  const { tags } = way;
  if (!isClosed(way) || !(tags.building || tags["building:part"])) continue;
  // A construction site is not a building yet, and a fence is not one at all.
  if (tags.building === "construction" || tags.barrier) {
    if (tags.barrier && tags.name) outlines.push({ ring: ringOf(way), name: tags.name });
    if (tags.building === "construction") continue;
  }
  const ring = ringOf(way);
  if (!touchesBox(ring) || area(ring) < MIN_AREA) continue;
  const floors = Number.parseInt(tags["building:levels"], 10) || null;
  const recorded = metres(tags.height);
  const entry = {
    id: way.id,
    name: tags["name:en"] ?? tags.name ?? null,
    ring,
    height: recorded ?? (floors ? round(floors * METRES_PER_LEVEL) : null),
    measured: recorded !== null,
    floors,
    part: Boolean(tags["building:part"]),
  };
  if (!entry.part) outlines.push({ ring, name: entry.name });
  buildings.push(entry);
}
for (const building of buildings) {
  // A tower on a named podium belongs to it.
  if (!building.part) continue;
  building.name = outlines.find((outline) => outline.name && contains(outline.ring, middle(building.ring)))?.name ?? null;
}

const roadWidth = { secondary: 11, secondary_link: 6, tertiary: 9, tertiary_link: 6, unclassified: 8, residential: 7, primary: 13, trunk: 14, motorway: 15, motorway_link: 7, trunk_link: 7, primary_link: 7, service: 4.5 };
const roads = [];
const paths = [];
for (const way of ways) {
  const kind = way.tags.highway;
  if (!kind) continue;
  const lines = clipLine(pointsOf(way)).map(rounded);
  if (roadWidth[kind]) {
    for (const line of lines) roads.push({ width: roadWidth[kind], bridge: way.tags.bridge === "yes", minor: kind === "service", line });
  } else if (["footway", "path", "pedestrian", "cycleway"].includes(kind) && !isClosed(way)) {
    for (const line of lines.filter((line) => Math.hypot(...line[0]) < PATH_REACH)) paths.push({ bridge: way.tags.bridge === "yes", line });
  }
}

const data = {
  attribution: "© OpenStreetMap contributors (ODbL)",
  origin: ORIGIN,
  box: BOX,
  sea,
  water: areas((tags) => tags.natural === "water"),
  parks: areas((tags) => ["park", "garden", "playground"].includes(tags.leisure) || tags.landuse === "grass"),
  sand: areas((tags) => tags.natural === "sand"),
  piers: ways.filter((way) => way.tags.man_made === "pier").map((way) => rounded(pointsOf(way))),
  roads,
  paths,
  buildings,
};

await mkdir(path.dirname(OUTPUT), { recursive: true });
const json = JSON.stringify(data);
await writeFile(OUTPUT, `${json}\n`);
console.log(
  `Wrote ${buildings.length} buildings, ${roads.length} roads, ${paths.length} paths, ${sea.length} sea areas, ` +
    `${(json.length / 1024).toFixed(0)} KiB → ${path.relative(process.cwd(), OUTPUT)}`,
);
