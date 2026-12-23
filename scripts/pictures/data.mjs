/**
 * Gets what the pictures are drawn from, into `.data` in this folder (not in
 * Git): buildings, sea, parks and communities from the backend's database, which
 * is only read, and the main roads from OpenFreeMap, the app's base map.
 *
 *   npm run pictures:data
 *
 * The backend's Postgres must be running with its data. Its folder is
 * `../dubai_radar_backend`, or `BACKEND_DIR`. Runs with `--use-env-proxy` so it
 * also works behind an HTTP proxy.
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

import { VectorTile } from "@mapbox/vector-tile"; // comes with maplibre-gl, as does pbf
import { PbfReader } from "pbf";

const folder = new URL(".data/", import.meta.url);
await mkdir(folder, { recursive: true });

/** Metres east and north of a point near Emirates Hills: small numbers, and flat ground. */
const ORIGIN = [325_000, 2_780_000];
const inMetres = (shape) => `st_translate(st_transform(${shape}, 32640), -${ORIGIN[0]}, -${ORIGIN[1]})`;
/** Only the list of points, without the words around it. */
const points = (shape, decimals) =>
  `regexp_replace(st_asgeojson(${shape}, ${decimals}), '^.*"coordinates":|}$', '', 'g')`;

const queries = {
  // height; from; roof; height of the roof; is drawn in parts; is a part; outline
  "tall.csv": `
    select round(height_m::numeric, 1), round(coalesce(min_height_m, 0)::numeric, 1), coalesce(roof_shape, ''),
           round(coalesce(roof_height_m, 0)::numeric, 1), coalesce(has_parts, false)::int,
           coalesce(is_part, false)::int, ${points(inMetres("footprint"), 1)}
      from massing where height_m is not null`,
  // Without a recorded height, as the smallest box around each: x; y; both sides; direction; area
  "low.csv": `
    with boxes as (
      select st_orientedenvelope(${inMetres("footprint")}) as box, st_area(footprint::geography) as area
        from massing where height_m is null and not is_part),
    corners as (
      select st_centroid(box) as middle, area, st_pointn(st_exteriorring(box), 1) as a,
             st_pointn(st_exteriorring(box), 2) as b, st_pointn(st_exteriorring(box), 3) as c
        from boxes where st_geometrytype(box) = 'ST_Polygon' and area > 20)
    select round(st_x(middle)::numeric, 1), round(st_y(middle)::numeric, 1), round(st_distance(a, b)::numeric, 1),
           round(st_distance(b, c)::numeric, 1), round(st_azimuth(a, b)::numeric, 3), round(area::numeric)
      from corners`,
  // kind; outlines
  "areas.csv": `
    select 'sea', ${points(`st_multi(st_simplifypreservetopology(${inMetres("geom")}, 4))`, 0)} from sea
    union all
    select kind, ${points(`st_multi(st_simplifypreservetopology(${inMetres("geom")}, 3))`, 0)}
      from view_targets where kind in ('park', 'water') and st_dimension(geom) = 2`,
  // The sea and waters larger than four hectares, for the map of prices
  "water.json": `
    with around as (select st_makeenvelope(54.90, 24.80, 55.62, 25.36, 4326) as box),
    water as (
      select geom from sea
      union all
      select st_makevalid(geom) from view_targets
       where kind = 'water' and st_dimension(geom) = 2 and st_area(geom::geography) > 40000)
    select st_asgeojson(st_simplifypreservetopology(st_intersection(box, st_union(geom)), 0.0001), 5)
      from around, water group by box`,
  // The outlines as the API gives them
  "communities.json": `
    select json_agg(st_asgeojson(st_multi(st_simplifypreservetopology(boundary, 0.0002)), 6)::json order by name)
      from areas where boundary is not null`,
};

const psql = ["compose", "exec", "-T", "postgres", "psql", "-U", "dr_owner", "-d", "dubai_radar"];
for (const [file, query] of Object.entries(queries)) {
  const rows = execFileSync("docker", [...psql, "-qAt", "-F", ";", "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    cwd: process.env.BACKEND_DIR ?? new URL("../../../dubai_radar_backend/", import.meta.url),
    input: `begin read only; set local statement_timeout = '180s'; ${query}; commit;`,
    maxBuffer: 256 * 1024 * 1024,
  });
  await writeFile(new URL(file, folder), rows);
  console.log(file, `${Math.round(rows.length / 1024)} KB`);
}

/* ---- Roads ---- */

const ZOOM = 12;
const TILES = 2 ** ZOOM;
/** West, south, east and north of what the pictures can show. */
const [WEST, SOUTH, EAST, NORTH] = [54.98, 24.9, 55.62, 25.36];
const MAIN_ROADS = ["motorway", "trunk", "primary", "secondary", "tertiary"];

const column = (lng) => Math.floor(((lng + 180) / 360) * TILES);
const row = (lat) => {
  const angle = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * TILES);
};

/** The same projection as the database's (UTM zone 40 north), good to a metre here. */
function toMetres(lng, lat) {
  const [axis, scale, flattening] = [6_378_137, 0.9996, 1 / 298.257223563];
  const e2 = flattening * (2 - flattening);
  const phi = (lat * Math.PI) / 180;
  const [sin, cos, tan] = [Math.sin(phi), Math.cos(phi), Math.tan(phi)];
  const curve = axis / Math.sqrt(1 - e2 * sin * sin);
  const [t, c] = [tan * tan, (e2 / (1 - e2)) * cos * cos];
  const a = (cos * (lng - 57) * Math.PI) / 180;
  const meridian =
    axis *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32) * Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256) * Math.sin(4 * phi));
  return [
    500_000 + scale * curve * (a + ((1 - t + c) * a ** 3) / 6) - ORIGIN[0],
    scale * (meridian + curve * tan * (a ** 2 / 2 + ((5 - t + 9 * c + 4 * c ** 2) * a ** 4) / 24)) -
      ORIGIN[1],
  ];
}

const { tiles } = await (await fetch("https://tiles.openfreemap.org/planet")).json();
async function roadsOf(x, y) {
  const url = tiles[0].replace("{z}", ZOOM).replace("{x}", x).replace("{y}", y);
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  const layer = new VectorTile(new PbfReader(new Uint8Array(await answer.arrayBuffer()))).layers
    .transportation;
  const roads = [];
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const road = layer.feature(i);
    if (!MAIN_ROADS.includes(road.properties.class) || road.properties.ramp) continue;
    for (const line of road.loadGeometry()) {
      const metres = line.map((point) => {
        const across = (x + point.x / layer.extent) / TILES;
        const down = (y + point.y / layer.extent) / TILES;
        const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * down))) * 180) / Math.PI;
        return toMetres(across * 360 - 180, lat).map(Math.round);
      });
      roads.push([road.properties.class, metres]);
    }
  }
  return roads;
}

const jobs = [];
for (let x = column(WEST); x <= column(EAST); x++)
  for (let y = row(NORTH); y <= row(SOUTH); y++) jobs.push([x, y]);
const roads = [];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) roads.push(...(await roadsOf(...job)));
  }),
);
await writeFile(new URL("roads.json", folder), JSON.stringify(roads));
console.log("roads.json", roads.length, "roads");
