import { outerRings } from "@/entities/catalogue/lib/format";
import { FEW_RECORDS, priceLevel, type PriceScale } from "@/entities/catalogue/lib/price-scale";
import type { Area } from "@/shared/api/generated/model";
import type { LngLat } from "@/shared/lib/geo";

/**
 * Home's small map of prices (ADR-035): every community that has a price for its
 * sales and a place, over the still map in `pictures/dubai.svg` (sea, larger
 * waters and all community outlines).
 *
 * Both are drawn in the same units: 10 metres, from the point below, north up.
 */
const ORIGIN: LngLat = [55.25, 25.1];
const UNITS_PER_LNG = 11_132 * Math.cos((25.1 * Math.PI) / 180);
const UNITS_PER_LAT = 11_080;
/** Outlines may leave out bends smaller than this (units). */
const TOLERANCE = 3;
/** Communities smaller than this (units) are picked by nearness: too small for a finger. */
const SMALL = 200;

type Point = readonly [number, number];

/**
 * How each layout looks at the city: what lies in its middle, how much of the
 * picture's longer side one unit takes (in percent), and how far it is turned.
 * A phone sees it with north up; a wide picture is turned until the coast lies
 * level, so that the city fills it.
 */
export const mapViews = {
  tall: { x: 150, y: -240, zoom: 0.0237, turn: 0 },
  wide: { x: -189, y: -166, zoom: 0.0247, turn: 43 },
} as const;

export interface PricedCommunity {
  id: string;
  name: string;
  /** Median price of its sales, AED per square foot. */
  price: number;
  sales: number;
  /** Where the price stands between the ends of the colour scale, 0 to 1. */
  level: number;
  few: boolean;
  /** Its outline; a community known by a point only has none and is a dot. */
  outline: string | null;
  small: boolean;
  /** Its middle, in units. */
  at: Point;
  /** The same in each layout, from the middle of the picture, in percent of its longer side. */
  tall: Point;
  wide: Point;
}

const toUnits = ([lng, lat]: LngLat): Point => [(lng - ORIGIN[0]) * UNITS_PER_LNG, (ORIGIN[1] - lat) * UNITS_PER_LAT];

/** Leaves out the points a line does without (Douglas and Peucker). */
function simplify(line: readonly Point[]): Point[] {
  if (line.length < 3) return [...line];
  const [first, last] = [line[0], line[line.length - 1]];
  const length = Math.hypot(last[0] - first[0], last[1] - first[1]);
  let widest = 0;
  let split = 0;
  line.forEach(([x, y], i) => {
    const away = length
      ? Math.abs((last[0] - first[0]) * (first[1] - y) - (first[0] - x) * (last[1] - first[1])) / length
      : Math.hypot(x - first[0], y - first[1]);
    if (away > widest) [widest, split] = [away, i];
  });
  if (widest <= TOLERANCE) return [first, last];
  return [...simplify(line.slice(0, split + 1)).slice(0, -1), ...simplify(line.slice(split))];
}

function toPath(ring: readonly Point[]): string {
  const points = simplify(ring).slice(0, -1);
  if (points.length < 3) return "";
  let [x, y] = points[0].map(Math.round);
  let path = `M${x} ${y}l`;
  for (const point of points.slice(1)) {
    const [nextX, nextY] = point.map(Math.round);
    path += `${path.endsWith("l") || nextX < x ? "" : " "}${nextX - x}${nextY < y ? "" : " "}${nextY - y}`;
    [x, y] = [nextX, nextY];
  }
  return `${path}z`;
}

function seenFrom([x, y]: Point, view: (typeof mapViews)[keyof typeof mapViews]): Point {
  const turn = (view.turn * Math.PI) / 180;
  const [dx, dy] = [(x - view.x) * view.zoom, (y - view.y) * view.zoom];
  const round = (value: number) => Math.round(value * 10) / 10;
  return [round(dx * Math.cos(turn) - dy * Math.sin(turn)), round(dx * Math.sin(turn) + dy * Math.cos(turn))];
}

/**
 * Names that stand on the map, to find one's way: how far from their community,
 * in the same percent, and whether they begin (0) or end (1) there.
 */
export const mapNames: Record<string, Record<keyof typeof mapViews, readonly [number, number, 0 | 1]>> = {
  "palm-jumeirah": { tall: [-3.5, -8.5, 0], wide: [7.5, -3, 0] },
  "dld-dubai-hills": { tall: [-2.4, 0, 1], wide: [1.4, -1.2, 0] },
};

/** The communities to draw, large ones first, so that small ones and dots lie on top. */
export function pricedCommunities(areas: Area[], scale: PriceScale): PricedCommunity[] {
  const drawn = areas.flatMap((area) => {
    const market = area.market.buy;
    const rings = outerRings(area.boundary as { type?: string; coordinates?: unknown }).map((ring) =>
      ring.map(toUnits),
    );
    const points = rings.flat();
    if (!market?.medianAedPerSqft || (points.length === 0 && !area.center)) return [];

    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const at: Point = area.center
      ? toUnits(area.center as LngLat)
      : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const size = points.length ? Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) : 0;
    const community: PricedCommunity = {
      id: area.id,
      name: area.name,
      price: market.medianAedPerSqft,
      sales: market.recordCount,
      level: priceLevel(market.medianAedPerSqft, scale),
      few: market.recordCount < FEW_RECORDS,
      outline: rings.map(toPath).join("") || null,
      small: size < SMALL * 2,
      at: [Math.round(at[0]), Math.round(at[1])],
      tall: seenFrom(at, mapViews.tall),
      wide: seenFrom(at, mapViews.wide),
    };
    return [{ community, size }];
  });
  return drawn.sort((a, b) => b.size - a.size).map(({ community }) => community);
}
