import * as THREE from "three";

import { cleanRing, offsetRing } from "@/shared/three/geometry";

import {
  BEACH_TURN,
  beachBlocks,
  creekTower,
  extraWater,
  lagoons,
  marinaHotel,
  plannedTowers,
  recordedLooks,
  type Finish,
  type Point,
} from "../data/artwork";
import raw from "../data/creek-harbour.json";
import type { LookName } from "../data/looks";

export interface Road {
  width: number;
  bridge: boolean;
  minor: boolean;
  line: Point[];
}

/** The recorded part (`npm run data:district`). */
interface Recorded {
  attribution: string;
  origin: [number, number];
  box: [number, number, number, number];
  sea: Point[][];
  water: Point[][];
  parks: Point[][];
  sand: Point[][];
  piers: Point[][];
  roads: Road[];
  paths: { bridge: boolean; line: Point[] }[];
  buildings: {
    id: number;
    name: string | null;
    ring: Point[];
    height: number | null;
    measured: boolean;
    floors: number | null;
    part: boolean;
  }[];
}

export const recorded = raw as unknown as Recorded;

/**
 * - `recorded`: outline and height are in OpenStreetMap.
 * - `approximate`: it stands there, but its height (or shape) is read from pictures.
 * - `planned`: only in the developer's artwork.
 */
export type BlockStatus = "recorded" | "approximate" | "planned";

export interface Block {
  key: string;
  name: string | null;
  status: BlockStatus;
  /** Which part of the district it stands in, for a name when it has none. */
  place: "island" | "beach" | "district";
  ring: Point[];
  top: number;
  look: LookName;
  finish: Finish;
  /** Only for `recorded` blocks. */
  height: number | null;
  measured: boolean;
  floors: number | null;
  /** Close to where people look: drawn with ribs and balconies. */
  near: boolean;
}

/** Repeatable "random" numbers from 0 to 1, so the city is the same on every visit. */
export function dice(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function contains(ring: Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function middleOf(ring: Point[]): Point {
  const xs = ring.map((point) => point[0]);
  const ys = ring.map((point) => point[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** Turns points given around (0, 0) by `degrees` anticlockwise and moves them to `at`. */
export function place(points: Point[], at: Point, degrees: number): Point[] {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return points.map(([x, y]) => [at[0] + x * c - y * s, at[1] + x * s + y * c]);
}

export function box(wide: number, deep: number): Point[] {
  const [x, y] = [wide / 2, deep / 2];
  return [[-x, -y], [x, -y], [x, y], [-x, y]];
}

/** A ring through the same points with its corners rounded off. */
function smooth(ring: Point[], pieces: number): Point[] {
  const curve = new THREE.CatmullRomCurve3(ring.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "centripetal");
  return cleanRing(curve.getSpacedPoints(pieces).map(({ x, y }): Point => [x, y]));
}

/** The swimming lagoons, with soft shores. */
export const bathing: Point[][] = lagoons.map((ring) => offsetRing(smooth(ring, 36), 3));

/** Sand around them: the beach on one side, a thin dam against the canal on the other. */
export const beaches: Point[][] = bathing.map((ring) => offsetRing(ring, 16));

/** Answers "what is here?" quickly, by sorting shapes into squares of a grid. */
class Index {
  private readonly cells = new Map<string, Set<Point[]>>();
  private static readonly SIZE = 60;

  add(ring: Point[]) {
    const xs = ring.map((point) => Math.floor(point[0] / Index.SIZE));
    const ys = ring.map((point) => Math.floor(point[1] / Index.SIZE));
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
        const key = `${x},${y}`;
        const cell = this.cells.get(key) ?? new Set();
        cell.add(ring);
        this.cells.set(key, cell);
      }
    }
  }

  hits(x: number, y: number): boolean {
    const cell = this.cells.get(`${Math.floor(x / Index.SIZE)},${Math.floor(y / Index.SIZE)}`);
    if (cell) for (const ring of cell) if (contains(ring, x, y)) return true;
    return false;
  }
}

/** The strip a road covers, one quadrilateral per piece, `extra` metres wider on each side. */
function strips(line: Point[], width: number): Point[][] {
  return line.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = line[i];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [dx, dy] = [((x2 - x1) / length) * (width / 2), ((y2 - y1) / length) * (width / 2)];
    return [
      [x1 - dx + dy, y1 - dy - dx],
      [x2 + dx + dy, y2 + dy - dx],
      [x2 + dx - dy, y2 + dy + dx],
      [x1 - dx - dy, y1 - dy + dx],
    ];
  });
}

const onIsland = ([x, y]: Point) => {
  // West of the canal and north of its mouth.
  return x > -480 && x < 440 && y > -640 && y < 600 && x - y * 0.45 < 330;
};

/** Everything that stands or lies in the district, worked out once. */
export class Site {
  readonly blocks: Block[] = [];
  readonly water = new Index();
  /** Lagoons and pools. */
  readonly pools = new Index();
  /** Beaches reach out over the recorded canal, so a boat has to stay clear of them. */
  readonly sand = new Index();
  readonly roads = new Index();
  readonly built = new Index();

  constructor() {
    for (const ring of [...recorded.sea, ...recorded.water, ...extraWater]) this.water.add(ring);
    for (const ring of bathing) this.pools.add(ring);
    this.pools.add(marinaHotel.pool);
    for (const ring of beaches) this.sand.add(ring);
    for (const road of recorded.roads) {
      for (const strip of strips(road.line, road.width + (road.minor ? 1 : 4))) this.roads.add(strip);
    }
    this.addRecorded();
    this.addBeach();
    this.addHotel();
    this.addPlanned();
    this.addSkyline();
  }

  /** Free ground: not water, road or building. */
  isFree(x: number, y: number): boolean {
    return !this.water.hits(x, y) && !this.pools.hits(x, y) && !this.roads.hits(x, y) && !this.built.hits(x, y);
  }

  private add(block: Block) {
    this.blocks.push(block);
    this.built.add(offsetRing(block.ring, 3));
  }

  /** Open water, away from any shore by `margin` metres. */
  isOpenWater(x: number, y: number, margin: number): boolean {
    return [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(
      ([dx, dy]) => this.water.hits(x + dx, y + dy) && !this.sand.hits(x + dx, y + dy),
    );
  }

  /** Whether a block of this outline would stand on something else. */
  private isClear(ring: Point[], margin: number): boolean {
    const wide = offsetRing(ring, margin);
    const checks = [middleOf(ring), ...ring, ...wide, ...wide.map((point, i): Point => {
      const next = wide[(i + 1) % wide.length];
      return [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
    })];
    return checks.every(([x, y]) => this.isFree(x, y));
  }

  private addRecorded() {
    // Where the planned towers go, today's sheds and site offices are left out, as in the pictures.
    const replaced = plannedTowers.map((tower) => tower.at);
    for (const item of recorded.buildings) {
      const ring = cleanRing(item.ring);
      const at = middleOf(ring);
      if (ring.length < 3) continue;
      const isle = onIsland(at);
      const known = item.height !== null;
      if (!known && replaced.some((tower) => Math.hypot(tower[0] - at[0], tower[1] - at[1]) < 60)) continue;
      const look = recordedLooks[item.id];
      const big = ring.length > 3 && item.name !== null;
      this.add({
        key: `osm-${item.id}`,
        name: item.name,
        status: known ? "recorded" : "approximate",
        place: isle ? "island" : at[0] < 480 && at[1] > -640 && at[0] > 200 ? "beach" : "district",
        ring,
        top: item.height ?? (item.id === 1064712003 ? 33 : isle && big ? 15 : 7),
        look: look?.look ?? (item.id === 1064712003 ? "resort" : !isle ? "plain" : known ? "resort" : "podium"),
        finish: look?.finish ?? ((known && isle) || item.id === 1064712003 ? "terraces" : "flat"),
        height: item.height,
        measured: item.measured,
        floors: item.floors,
        near: isle || at[0] > 200,
      });
    }
  }

  private addBeach() {
    const roll = dice(11);
    const styles = ["beachWhite", "beachCream", "beachBrown", "beachWhite", "beachCream"] as const;
    const placed: Point[] = [];
    beachBlocks.forEach((at, i) => {
      const flip = i % 3 === 1;
      const wing = roll() > 0.5 ? 1 : -1;
      // A bar with a wing at one end: an L, turned along or across the grid.
      const outline: Point[] = [
        [-24, -14], [24, -14], [24, 13], [wing > 0 ? 24 : -3, 13], [wing > 0 ? 24 : -3, 26], [wing > 0 ? 3 : -24, 26], [wing > 0 ? 3 : -24, 13], [-24, 13],
      ];
      const ring = cleanRing(place(outline, at, BEACH_TURN + (flip ? 90 : 0)));
      const shrink = this.isClear(ring, 0) ? ring : cleanRing(place(box(40, 23), at, BEACH_TURN + (flip ? 90 : 0)));
      if (!this.isClear(shrink, -4) || placed.some((other) => Math.hypot(other[0] - at[0], other[1] - at[1]) < 36)) return;
      placed.push(at);
      // Taller along the water, as in the pictures.
      const front = at[0] < 312 || (at[0] < 460 && at[1] > -262) || (at[0] < 520 && at[1] > -70);
      this.add({
        key: `beach-${i}`,
        name: null,
        status: "approximate",
        place: "beach",
        ring: shrink,
        top: Math.round(front ? 42 + roll() * 8 : 31 + roll() * 12),
        look: styles[(i * 7 + (front ? 0 : 2)) % styles.length],
        finish: "terraces",
        height: null,
        measured: false,
        floors: null,
        near: true,
      });
    });
  }

  private addHotel() {
    const { middle, radius, wings, size, height } = marinaHotel;
    const around = (angle: number): Point => [
      middle[0] + Math.cos((angle * Math.PI) / 180) * radius,
      middle[1] + Math.sin((angle * Math.PI) / 180) * radius,
    ];
    const part = (key: string, ring: Point[], top: number, finish: Finish) =>
      this.add({
        key,
        name: null,
        status: "planned",
        place: "island",
        ring: cleanRing(ring),
        top,
        look: "resort",
        finish,
        height: null,
        measured: false,
        floors: null,
        near: true,
      });
    wings.forEach((angle, i) => part(`hotel-${i}`, place(box(...size), around(angle), angle + 90), height - (i % 2) * 4, "flat"));
    // Pavilions with brown hipped roofs where the wings meet and end.
    [wings[0] + 19, ...wings.map((angle) => angle - 19)].forEach((angle, i) =>
      part(`hotel-pavilion-${i}`, place(box(17, 23), around(angle), angle + 90), height + 6, "hip"),
    );
  }

  private addPlanned() {
    plannedTowers.forEach((tower, i) => {
      this.add({
        key: `planned-${i}`,
        name: null,
        status: "planned",
        place: onIsland(tower.at) ? "island" : "district",
        ring: cleanRing(place(box(...tower.size), tower.at, tower.turn ?? BEACH_TURN)),
        top: tower.height,
        look: tower.look,
        finish: tower.finish,
        height: null,
        measured: false,
        floors: null,
        near: true,
      });
    });
  }

  /** The master plan's skyline around the Creek Tower: a grid of towers, thinning into rows of lower blocks. */
  private addSkyline() {
    const roll = dice(29);
    const [tx, ty] = creekTower.at;
    const looksHigh = ["sand", "bronze", "slate", "ivory", "portal", "sand", "slate"] as const;
    const finishes = ["crown", "steps", "flat", "crown"] as const;
    for (let gx = 150; gx < 2150; gx += 88) {
      for (let gy = -1760; gy < 60; gy += 84) {
        const at: Point = [gx + (roll() - 0.5) * 34, gy + (roll() - 0.5) * 34];
        const [skip, size, tall, style, end] = [roll(), roll(), roll(), roll(), roll()];
        const fromTower = Math.hypot(at[0] - tx, at[1] - ty);
        const low = at[0] < 470 || at[1] < -1330;
        if (fromTower < creekTower.plaza + 30 || skip > (low ? 0.86 : 0.74)) continue;
        // Creek Beach and the mangroves along the shore keep their place.
        if (at[1] > -690 && at[0] < 540) continue;
        if (at[0] - 0.62 * (at[1] + 1100) < 200 && at[0] < 480) continue;
        const ring = cleanRing(place(box(26 + size * 14, 24 + end * 10), at, low ? 4 : BEACH_TURN - 12));
        if (!this.isClear(ring, 10)) continue;
        const height = low
          ? 28 + tall * 26
          : Math.max(70, 250 - fromTower * 0.13 + (tall - 0.5) * 120);
        this.add({
          key: `skyline-${Math.round(gx)}-${gy}`,
          name: null,
          status: "planned",
          place: "district",
          ring,
          top: Math.round(height),
          look: low ? (["beachCream", "beachBrown", "beachWhite"] as const)[Math.floor(style * 3)] : looksHigh[Math.floor(style * looksHigh.length)],
          finish: low ? "terraces" : finishes[Math.floor(end * finishes.length)],
          height: null,
          measured: false,
          floors: null,
          near: false,
        });
      }
    }
  }
}
