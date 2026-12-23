import * as THREE from "three";

import { offsetRing } from "@/shared/three/geometry";

import type { Point } from "../data/artwork";
import { looks, lookOf, solids, type LookName } from "../data/looks";
import { box, middleOf, place, type Block } from "./site";
import type { Solids } from "./solids";

/** The ring drawn in by `metres`, or null when it is too small for that. */
function inset(ring: Point[], metres: number): Point[] | null {
  const smaller = offsetRing(ring, -metres);
  const size = (points: Point[]) => {
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  };
  return size(ring) > metres * 2 + 7 ? smaller : null;
}

/** Points every `every` metres along each wall of a ring, with the way it faces. */
function* alongWalls(ring: Point[], every: number, margin: number) {
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < every) continue;
    const count = Math.max(1, Math.round((length - margin * 2) / every));
    const step = (length - margin * 2) / count;
    const [dx, dy] = [(x2 - x1) / length, (y2 - y1) / length];
    for (let k = 0; k <= count; k++) {
      const s = margin + k * step;
      yield { at: [x1 + dx * s, y1 + dy * s] as Point, along: [dx, dy] as Point, out: [dy, -dx] as Point };
    }
  }
}

/** A shaft with its windows, ribs, balconies and flat roof. */
function shaft(out: Solids, ring: Point[], foot: number, top: number, name: LookName, seed: number, near: boolean) {
  const look = lookOf(name);
  out.walls(ring, foot, top, { color: look.wall, look: name, seed });
  out.lid(ring, top, look.roof);
  if (!near) return;
  if (look.balconies) {
    const { depth, every } = look.balconies;
    const slab = offsetRing(ring, depth);
    for (let y = foot + look.floor * every; y < top - look.frame[1] + 0.5; y += look.floor * every) {
      out.walls(slab, y - 0.16, y + 0.16, { color: look.wall });
      out.lid(slab, y + 0.16, look.wall);
      out.lid(slab, y - 0.16, look.wall, true);
    }
  }
  if (look.ribs) {
    const { every, depth, width } = look.ribs;
    for (const { at, along, out: face } of alongWalls(ring, every, width / 2)) {
      const half = width / 2;
      const corner = (s: number, d: number): Point => [at[0] + along[0] * s + face[0] * d, at[1] + along[1] * s + face[1] * d];
      const rib = [corner(-half, depth), corner(half, depth), corner(half, -0.1), corner(-half, -0.1)];
      out.walls(rib, foot, top, { color: look.wall });
      out.lid(rib, top, look.wall);
    }
  }
}

/** Plant rooms and lift heads: what every flat roof carries. */
function roofRoom(out: Solids, ring: Point[], top: number, height: number, color: string) {
  const room = inset(ring, 5);
  if (room) out.block(room, top, top + height, color);
}

function parapet(out: Solids, ring: Point[], top: number, height: number, color: string) {
  const inside = offsetRing(ring, -0.6);
  out.walls(ring, top, top + height, { color });
  out.walls([...inside].reverse(), top, top + height, { color });
  ring.forEach((point, i) => {
    const next = (i + 1) % ring.length;
    const at = ([x, y]: Point) => [x, top + height, -y] as const;
    out.quad(at(point), at(ring[next]), at(inside[next]), at(inside[i]), { color });
  });
}

/** A four-sided roof with eaves, over a rectangular ring. */
function hipRoof(out: Solids, ring: Point[], top: number, height: number, color: string) {
  const eaves = offsetRing(ring, 1.4);
  const long = Math.hypot(eaves[1][0] - eaves[0][0], eaves[1][1] - eaves[0][1]) >= Math.hypot(eaves[2][0] - eaves[1][0], eaves[2][1] - eaves[1][1]);
  const [a, b, c, d] = long ? eaves : [eaves[1], eaves[2], eaves[3], eaves[0]];
  const mid = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const [left, right] = [mid(a, d), mid(b, c)];
  const depth = Math.hypot(a[0] - d[0], a[1] - d[1]) / 2;
  const length = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const t = Math.min(0.5, depth / length);
  const ridge = [t, 1 - t].map((s): Point => [left[0] + (right[0] - left[0]) * s, left[1] + (right[1] - left[1]) * s]);
  const low = ([x, y]: Point) => [x, top, -y] as const;
  const high = ([x, y]: Point) => [x, top + height, -y] as const;
  out.quad(low(a), low(b), high(ridge[1]), high(ridge[0]), { color });
  out.quad(low(c), low(d), high(ridge[0]), high(ridge[1]), { color });
  out.triangle(low(b), low(c), high(ridge[1]), { color });
  out.triangle(low(d), low(a), high(ridge[0]), { color });
  out.lid(eaves, top, color, true);
}

/** The white classic tower of Creek Beach: set back twice, a columned lantern and a dome. */
function classicTower(out: Solids, ring: Point[], top: number, name: LookName, seed: number) {
  const { wall } = looks[name];
  const waist = top * 0.72;
  const upper = inset(ring, 3) ?? ring;
  shaft(out, ring, 0, waist, name, seed, true);
  out.block(offsetRing(ring, 0.9), waist - 1.2, waist + 0.6, wall);
  shaft(out, upper, waist, top, name, seed, true);
  out.block(offsetRing(upper, 1.3), top - 1, top + 1.4, wall);
  const at = middleOf(ring);
  // The lantern: a ring of columns under a dome. Above the counted floors.
  const lantern = inset(upper, 4) ?? upper;
  out.block(lantern, top + 1.4, top + 4.4, wall);
  for (const { at: foot } of alongWalls(offsetRing(lantern, -1.2), 5, 0)) {
    out.block(place(box(1.5, 1.5), foot, 27), top + 4.4, top + 13.4, wall);
  }
  const core = inset(lantern, 3.4);
  if (core) out.block(core, top + 4.4, top + 13.4, solids.concrete);
  out.block(offsetRing(lantern, 0.8), top + 13.4, top + 15.6, wall);
  const radius = 7.6;
  const dome: [number, number][] = [[radius + 1, top + 15.6], [radius + 1, top + 17.4]];
  for (let i = 0; i <= 8; i++) {
    const angle = (i / 8) * (Math.PI / 2);
    dome.push([Math.max(0.05, Math.cos(angle) * radius), top + 17.4 + Math.sin(angle) * radius * 0.92]);
  }
  out.round(at, dome, 24, solids.white);
}

/** Blocks that step back towards the top, with roof terraces and a stone foot. */
function terraced(out: Solids, block: Block, seed: number) {
  const { ring, top, look, near } = block;
  const { wall, floor } = lookOf(look);
  const foot = near && top > 20 ? Math.min(9.2, top * 0.25) : 0;
  if (foot > 0) {
    const wide = offsetRing(ring, 0.9);
    out.walls(wide, 0, foot, { color: looks.arcade.wall, look: "arcade", seed });
    out.lid(wide, foot, looks.arcade.roof);
  }
  const terrace = top - floor * 2;
  const upper = top > 18 ? inset(ring, 2.6) : null;
  shaft(out, ring, foot, upper ? terrace : top, look, seed, near);
  parapet(out, ring, upper ? terrace : top, 1.1, wall);
  if (!upper) return;
  out.walls(upper, terrace, top, { color: wall, look, seed });
  out.lid(upper, top, lookOf(look).roof);
  // A pergola and a lift head, as on the roofs in the pictures.
  roofRoom(out, upper, top, 2.8, seed > 0.5 ? solids.roofBrown : wall);
}

/** One building in full: how it stands, narrows and ends. */
export function addBuilding(out: Solids, block: Block, index: number) {
  const { ring, top, look, finish, near } = block;
  const seed = ((index * 0.618034) % 1) + 0.001;
  const { wall, floor } = lookOf(look);
  switch (finish) {
    case "lantern":
      classicTower(out, ring, top, look, seed);
      break;
    case "terraces":
      terraced(out, block, seed);
      break;
    case "hip":
      shaft(out, ring, 0, top, look, seed, near);
      hipRoof(out, ring, top, 6.5, solids.roofBrown);
      break;
    case "tilt": {
      // The crown is cut at a slant, high towards the island's middle.
      const [cx, cy] = middleOf(ring);
      const away = Math.hypot(cx, cy) || 1;
      const reach = Math.max(...ring.map(([x, y]) => Math.hypot(x - cx, y - cy)));
      const slope = ([x, y]: Point) => top - 9 + ((-(x - cx) * cx - (y - cy) * cy) / away / reach) * 9;
      out.walls(ring, 0, slope, { color: wall, look, seed });
      out.lid(ring, (point) => slope(point) - 3, solids.concrete);
      out.walls([...offsetRing(ring, -0.5)].reverse(), top - 30, slope, { color: wall });
      const { ribs } = lookOf(look);
      if (ribs) {
        for (const { at, along, out: face } of alongWalls(ring, ribs.every, 0.3)) {
          const corner = (s: number, d: number): Point => [at[0] + along[0] * s + face[0] * d, at[1] + along[1] * s + face[1] * d];
          const rib = [corner(-ribs.width / 2, ribs.depth), corner(ribs.width / 2, ribs.depth), corner(ribs.width / 2, -0.1), corner(-ribs.width / 2, -0.1)];
          out.walls(rib, 0, slope(at) + 0.4, { color: wall });
          out.lid(rib, slope(at) + 0.4, wall);
        }
      }
      break;
    }
    case "cap": {
      // A dark box on top of the green glass.
      const body = top - 9;
      shaft(out, ring, 0, body, look, seed, near);
      const cap = inset(ring, 1.8) ?? ring;
      out.block(cap, body, top, solids.dark);
      break;
    }
    case "steps": {
      const first = inset(ring, 2.6);
      const second = first && inset(first, 2.8);
      const [a, b] = [top - floor * 9, top - floor * 3.5];
      shaft(out, ring, 0, first ? a : top, look, seed, near);
      if (first) shaft(out, first, a, second ? b : top, look, seed, near);
      if (second) shaft(out, second, b, top, look, seed, near);
      break;
    }
    case "crown": {
      const roof = top - 4.5;
      shaft(out, ring, 0, roof, look, seed, near);
      parapet(out, ring, roof, 4.5, wall);
      roofRoom(out, ring, roof, 3.2, solids.concrete);
      break;
    }
    default:
      shaft(out, ring, 0, top, look, seed, near && top > 12);
      if (top > 12) roofRoom(out, ring, top, 3, solids.concrete);
  }
}

/** Plain prisms of all blocks, for working out what was tapped. */
export function tapGeometry(blocks: Block[]): { geometry: THREE.BufferGeometry; blockAt: (face: number) => Block | null } {
  const position: number[] = [];
  const ends: number[] = [];
  for (const { ring, top } of blocks) {
    ring.forEach(([x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length];
      position.push(x1, 0, -y1, x2, 0, -y2, x2, top, -y2, x1, 0, -y1, x2, top, -y2, x1, top, -y1);
    });
    for (const face of THREE.ShapeUtils.triangulateShape(ring.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
      for (const k of face) position.push(ring[k][0], top, -ring[k][1]);
    }
    ends.push(position.length / 9);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  return {
    geometry,
    blockAt(face) {
      const index = ends.findIndex((end) => face < end);
      return index === -1 ? null : blocks[index];
    },
  };
}
