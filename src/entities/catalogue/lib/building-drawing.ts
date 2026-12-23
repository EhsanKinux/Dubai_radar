import type { ModelShape } from "@/shared/api/generated/model";

/**
 * Draws a building from its real shapes (backend BE-039): the outlines and
 * heights OpenStreetMap and the Land Department know, seen from a little above.
 * Plain geometry, so the server and the browser draw the same picture.
 */

type Point = readonly [number, number];

/** What a path is, for its colour in `building-drawing.css`. Walls are 0 (in the shade) to 4 (in the light). */
export type DrawingTone = 0 | 1 | 2 | 3 | 4 | "roof" | "floors" | "shadow" | "plan";

export interface BuildingDrawing {
  width: number;
  height: number;
  /** From the back to the front. */
  paths: { tone: DrawingTone; d: string }[];
  /** The two rings on the ground, one inside the other. */
  rings: { cx: number; cy: number; rx: number; ry: number }[];
  /** Where the height is marked beside the building, and the height itself; none when it is not known. */
  mark: { x: number; top: number; ground: number; metres: number } | null;
}

const RAD = Math.PI / 180;
/** How far the eye looks down on the building. */
const TILT = 24 * RAD;
const DOWN = Math.sin(TILT);
const UP = Math.cos(TILT);
const WALL_TONES = 5;
/** Pixels between two lines of storeys, at the least. */
const FLOOR_GAP = 4.2;
/** Metres a storey can be high. Otherwise the recorded floors are not those of what is drawn. */
const STOREY = { least: 2.4, most: 8, usual: 3.6 };
/** Pixels to a metre, at the most: a villa is not drawn as large as a tower. */
const MAX_SCALE = 2.2;
/** Room for the height mark beside the building. */
const MARK_GAP = 8;
const MARK_WIDTH = 42;

const round = (value: number) => Math.round(value * 10) / 10;

/** Twice the area inside a ring, positive when it runs against the clock. */
function turning(ring: readonly Point[]): number {
  return ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    return sum + x * nextY - nextX * y;
  }, 0);
}

/** The outline without its repeated last point, against the clock. */
function openRing(outline: number[][]): Point[] {
  const points = outline.map(([x, y]): Point => [x, y]);
  const [first, last] = [points[0], points[points.length - 1]];
  if (first && last && first[0] === last[0] && first[1] === last[1]) points.pop();
  return turning(points) < 0 ? points.reverse() : points;
}

function middleOf(ring: readonly Point[]): Point {
  const sum = ring.reduce<Point>(([sx, sy], [x, y]) => [sx + x, sy + y], [0, 0]);
  return [sum[0] / ring.length, sum[1] / ring.length];
}

/** The smallest shape without dents around all points, for the shadow. */
function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const kept: Point[] = [];
    for (const point of list) {
      while (kept.length > 1 && side(kept[kept.length - 2], kept[kept.length - 1], point) <= 0) kept.pop();
      kept.push(point);
    }
    kept.pop();
    return kept;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

interface Solid {
  ring: Point[];
  base: number;
  /** 0 when the height is not known: the outline alone is drawn. */
  top: number;
  /** Where the walls end: below a pyramid or a dome. */
  eaves: number;
  roof: ModelShape["roof"];
}

/** Looks at the longest wall of the largest part, turned a third away. */
function lookingAt(solids: readonly Solid[]): number {
  const bulk = (solid: Solid) => turning(solid.ring) * Math.max(solid.top - solid.base, 1);
  const { ring } = solids.reduce((largest, solid) => (bulk(solid) > bulk(largest) ? solid : largest));
  let longest = 0;
  let outward = 0;
  ring.forEach(([x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    const length = Math.hypot(nextX - x, nextY - y);
    if (length > longest) {
      longest = length;
      outward = Math.atan2(nextY - y, x - nextX);
    }
  });
  return outward + Math.PI + 0.62;
}

/** `null` when there is nothing to draw. `width` and `height` are the size it is shown at, in pixels. */
export function drawBuilding(
  shapes: readonly ModelShape[],
  {
    floors,
    width = 160,
    height = 170,
    mark = true,
  }: { floors?: number | null; width?: number; height?: number; mark?: boolean } = {},
): BuildingDrawing | null {
  const solids = shapes
    .map((shape): Solid => {
      const top = shape.top ?? 0;
      const eaves = shape.roof ? Math.max(top - (shape.roofHeight ?? 0), shape.base) : top;
      return { ring: openRing(shape.outline), base: shape.base, top, eaves, roof: shape.roof };
    })
    .filter(({ ring }) => ring.length > 2);
  if (solids.length === 0) return null;

  // The eye: `ahead` is the way it looks, `right` its right hand; the light comes from the left, behind it.
  const heading = lookingAt(solids);
  const ahead: Point = [Math.sin(heading), Math.cos(heading)];
  const right: Point = [ahead[1], -ahead[0]];
  const light: Point = [-right[0] * 0.82 - ahead[0] * 0.57, -right[1] * 0.82 - ahead[1] * 0.57];
  const depth = ([x, y]: Point) => x * ahead[0] + y * ahead[1];
  const across = ([x, y]: Point) => x * right[0] + y * right[1];
  const down = (point: Point, z: number) => -(z * UP + depth(point) * DOWN);

  // Fit it into the picture, on rings as wide as what stands on the ground.
  const ground = solids.filter(({ base }) => base < 1).flatMap(({ ring }) => ring);
  const reach = Math.max(...(ground.length > 0 ? ground : solids[0].ring).map(([x, y]) => Math.hypot(x, y)), 12) * 1.12;
  const all = solids.flatMap(({ ring }) => ring.map(across));
  const [left, end] = [Math.min(...all), Math.max(...all)];
  const highest = Math.min(...solids.flatMap(({ ring, top }) => ring.map((point) => down(point, top))));
  const lowest = Math.max(...solids.flatMap(({ ring, base }) => ring.map((point) => down(point, base))), reach * DOWN);
  const tallest = Math.max(...solids.map(({ top }) => top));
  const marked = mark && tallest > 0;
  const room = marked ? width - MARK_WIDTH : width;
  const scale = Math.min(room / (end - left), width / (2 * reach), (height - 3) / (lowest - highest), MAX_SCALE);
  const originX = width - (room + (left + end) * scale) / 2;
  const originY = height - 1 - lowest * scale;
  const X = (point: Point) => round(across(point) * scale + originX);
  const Y = (point: Point, z: number) => round(down(point, z) * scale + originY);
  const at = (point: Point, z: number) => `${X(point)} ${Y(point, z)}`;
  const flat = (ring: readonly Point[], z: number) => `M${ring.map((point) => at(point, z)).join("L")}z`;

  /** How much light a wall gets, from 0 to 1; `null` when it is turned away from the eye. */
  const lit = (from: Point, to: Point, turnedAway: number) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const facing: Point = [(to[1] - from[1]) / length, (from[0] - to[0]) / length];
    if (depth(facing) >= turnedAway) return null;
    return (facing[0] * light[0] + facing[1] * light[1]) / 2 + 0.5;
  };
  const tone = (amount: number) =>
    Math.min(WALL_TONES - 1, Math.max(0, Math.floor(amount * WALL_TONES))) as DrawingTone;

  // One line for each storey, or for every second or third when they would be too close.
  const recorded = floors ? tallest / floors : 0;
  const storey = recorded >= STOREY.least && recorded <= STOREY.most ? recorded : STOREY.usual;
  const step = storey * Math.max(1, Math.ceil(FLOOR_GAP / (storey * scale * UP)));

  const paths: BuildingDrawing["paths"] = [];
  const backToFront = [...solids].sort(
    (a, b) => a.base - b.base || depth(middleOf(b.ring)) - depth(middleOf(a.ring)) || a.top - b.top,
  );
  for (const { ring, base, top, eaves, roof } of backToFront) {
    if (top === 0) {
      paths.push({ tone: "plan", d: flat(ring, 0) });
      continue;
    }
    if (base < 1) {
      const length = Math.min(top * 0.5, reach);
      const thrown = ring.map(([x, y]): Point => [x - light[0] * length, y - light[1] * length]);
      paths.push({ tone: "shadow", d: flat(hull([...ring, ...thrown]), 0) });
    }

    const walls = new Map<DrawingTone, string>();
    let lines = "";
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const amount = lit(from, to, -0.01);
      if (amount === null) return;
      const wide = round(X(to) - X(from));
      if (wide === 0) return;
      const [low, slope] = [Y(from, base), round(Y(to, base) - Y(from, base))];
      const wall = `M${X(from)} ${low}l${wide} ${slope}v${round(Y(from, eaves) - low)}l${-wide} ${-slope}z`;
      walls.set(tone(amount), (walls.get(tone(amount)) ?? "") + wall);
      if (Math.hypot(wide, slope) < 2.5) return;
      for (let z = base + step; z < eaves - step * 0.4; z += step) lines += `M${at(from, z)}l${wide} ${slope}`;
    });
    for (const [key, d] of walls) paths.push({ tone: key, d });
    if (lines) paths.push({ tone: "floors", d: lines });

    if (!roof) {
      paths.push({ tone: "roof", d: flat(ring, top) });
      continue;
    }
    // A dome is three bands that lean in; a pyramid is one.
    const middle = middleOf(ring);
    const bands: Point[] =
      roof === "dome"
        ? [0, 30, 60, 85].map((a): Point => [Math.cos(a * RAD), Math.sin(a * RAD)])
        : [
            [1, 0],
            [0.02, 1],
          ];
    const lean = (point: Point, [share, rise]: Point) =>
      at(
        [middle[0] + (point[0] - middle[0]) * share, middle[1] + (point[1] - middle[1]) * share],
        eaves + rise * (top - eaves),
      );
    for (let band = 0; band + 1 < bands.length; band++) {
      ring.forEach((from, i) => {
        const to = ring[(i + 1) % ring.length];
        const amount = lit(from, to, 0.25);
        if (amount === null) return;
        const corners = [
          lean(from, bands[band]),
          lean(to, bands[band]),
          lean(to, bands[band + 1]),
          lean(from, bands[band + 1]),
        ];
        paths.push({ tone: tone(amount + 0.08), d: `M${corners.join("L")}z` });
      });
    }
  }

  return {
    width,
    height,
    paths,
    rings: [1, 0.62].map((share) => ({
      cx: round(originX),
      cy: round(originY),
      rx: round(reach * scale * share),
      ry: round(reach * scale * share * DOWN),
    })),
    mark: marked
      ? {
          x: round(left * scale + originX - MARK_GAP),
          top: round(highest * scale + originY),
          ground: round(originY),
          metres: tallest,
        }
      : null,
  };
}
