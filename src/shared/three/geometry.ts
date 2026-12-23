import * as THREE from "three";

import type { ModelShape } from "@/shared/api/generated/model";

/**
 * Turns outlines in metres (`[east, north]`, backend BE-032) into meshes.
 * In the scene x points east, y up and z south, so north is -z.
 */
export type Point = [east: number, north: number];

/** Walls meeting at less than this look curved, so light flows over them. */
const SMOOTH_ANGLE = (32 * Math.PI) / 180;

function signedArea(ring: Point[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

/** An open ring without repeated points, anticlockwise (or clockwise, for a hole). */
export function cleanRing(raw: number[][], clockwise = false): Point[] {
  const ring: Point[] = [];
  for (const [x, y] of raw) {
    const last = ring.at(-1);
    if (!last || Math.hypot(last[0] - x, last[1] - y) > 0.05) ring.push([x, y]);
  }
  while (ring.length > 1 && Math.hypot(ring[0][0] - ring.at(-1)![0], ring[0][1] - ring.at(-1)![1]) <= 0.05) ring.pop();
  return signedArea(ring) > 0 === clockwise ? ring.reverse() : ring;
}

/** The outward direction of every wall of an anticlockwise ring. */
function wallNormals(ring: Point[]): Point[] {
  return ring.map(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    return [(y2 - y1) / length, -(x2 - x1) / length];
  });
}

/** The ring moved outward by `distance` metres; sharp corners are cut short. */
export function offsetRing(ring: Point[], distance: number): Point[] {
  const normals = wallNormals(ring);
  return ring.map(([x, y], i) => {
    const before = normals[(i - 1 + ring.length) % ring.length];
    const after = normals[i];
    const mid: Point = [before[0] + after[0], before[1] + after[1]];
    const length = Math.hypot(...mid);
    if (length < 0.2) return [x + after[0] * distance, y + after[1] * distance];
    const reach = Math.min(2, 2 / length) * distance;
    return [x + (mid[0] / length) * reach, y + (mid[1] / length) * reach];
  });
}

/** Growing vertex lists for one mesh made of many shapes. */
class Builder {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];

  private vertex(x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number) {
    this.position.push(x, y, z);
    this.normal.push(...n);
    this.uv.push(u, v);
  }

  /** Walls from `y0` to `y1`; `u` counts metres along the wall. */
  walls(ring: Point[], y0: number, y1: number) {
    const normals = wallNormals(ring);
    const count = ring.length;
    const blend = (a: Point, b: Point): Point => {
      if (a[0] * b[0] + a[1] * b[1] < Math.cos(SMOOTH_ANGLE)) return a;
      const length = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / length, (a[1] + b[1]) / length];
    };
    let u = 0;
    for (let i = 0; i < count; i++) {
      const [x1, n1] = ring[i];
      const [x2, n2] = ring[(i + 1) % count];
      const start = blend(normals[i], normals[(i - 1 + count) % count]);
      const end = blend(normals[i], normals[(i + 1) % count]);
      const s = [start[0], 0, -start[1]] as const;
      const e = [end[0], 0, -end[1]] as const;
      const u2 = u + Math.hypot(x2 - x1, n2 - n1);
      this.vertex(x1, y0, -n1, s, u, 0);
      this.vertex(x2, y0, -n2, e, u2, 0);
      this.vertex(x2, y1, -n2, e, u2, 1);
      this.vertex(x1, y0, -n1, s, u, 0);
      this.vertex(x2, y1, -n2, e, u2, 1);
      this.vertex(x1, y1, -n1, s, u, 1);
      u = u2;
    }
  }

  /** A flat top (or ground area) at height `y`, facing up; holes run clockwise. */
  cap(ring: Point[], y: number, holes: Point[][] = []) {
    const toVectors = (points: Point[]) => points.map(([x, n]) => new THREE.Vector2(x, n));
    const all = [ring, ...holes].flat();
    for (const face of THREE.ShapeUtils.triangulateShape(toVectors(ring), holes.map(toVectors))) {
      for (const index of face) {
        const [x, n] = all[index];
        this.vertex(x, y, -n, [0, 1, 0], x, n);
      }
    }
  }

  /** A roof narrowing from the ring at `y0` to a point at `y1`. */
  roof(ring: Point[], y0: number, y1: number, dome: boolean) {
    const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
    const cn = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    const steps = dome ? 8 : 1;
    const level = (step: number) => {
      const t = step / steps;
      const [scale, rise] = dome ? [Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)] : [1 - t, t];
      return { y: y0 + (y1 - y0) * rise, at: ([x, n]: Point) => [cx + (x - cx) * scale, cn + (n - cn) * scale] as const };
    };
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const face = (points: (readonly [number, number, number])[]) => {
      a.set(...points[0]);
      b.set(...points[1]).sub(a);
      c.set(...points[2]).sub(a);
      normal.crossVectors(b, c);
      if (normal.lengthSq() < 1e-8) return;
      normal.normalize();
      for (const [x, y, z] of points) this.vertex(x, y, z, [normal.x, normal.y, normal.z], 0, 0);
    };
    for (let step = 0; step < steps; step++) {
      const low = level(step);
      const high = level(step + 1);
      for (let i = 0; i < ring.length; i++) {
        const next = ring[(i + 1) % ring.length];
        const [x1, n1] = low.at(ring[i]);
        const [x2, n2] = low.at(next);
        const [x3, n3] = high.at(next);
        const [x4, n4] = high.at(ring[i]);
        face([[x1, low.y, -n1], [x2, low.y, -n2], [x3, high.y, -n3]]);
        face([[x1, low.y, -n1], [x3, high.y, -n3], [x4, high.y, -n4]]);
      }
    }
  }

  get vertexCount() {
    return this.position.length / 3;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    return geometry;
  }
}

/** Walls one metre tall, to be stretched to a storey. */
export function wallsGeometry(ring: Point[]): THREE.BufferGeometry {
  const builder = new Builder();
  builder.walls(ring, 0, 1);
  return builder.build();
}

/** A floor plate of `thickness` metres, its top at height 0. */
export function plateGeometry(ring: Point[], thickness: number): THREE.BufferGeometry {
  const builder = new Builder();
  builder.walls(ring, -thickness, 0);
  builder.cap(ring, 0);
  return builder.build();
}

/** A dome or pyramid `height` metres tall, standing at height 0. */
export function roofGeometry(ring: Point[], height: number, dome: boolean): THREE.BufferGeometry {
  const builder = new Builder();
  builder.roof(ring, 0, height, dome);
  return builder.build();
}

/** Flat areas (water, parks) as one mesh at height 0. */
export function areasGeometry(polygons: number[][][][]): THREE.BufferGeometry {
  const builder = new Builder();
  for (const [outer, ...islands] of polygons) {
    const ring = cleanRing(outer);
    if (ring.length < 3) continue;
    builder.cap(ring, 0, islands.map((hole) => cleanRing(hole, true)).filter((hole) => hole.length >= 3));
  }
  return builder.build();
}

/** How tall a shape without a recorded height is drawn: a flat pad. */
export const PAD_METRES = 0.4;

/**
 * The buildings around, as two meshes: those with a recorded or estimated
 * height, and flat pads for those without. The first carries `plan` on every
 * vertex: the middle of its building (x, z) and how far that reaches.
 */
export function surroundingsGeometry(shapes: ModelShape[]) {
  const solid = new Builder();
  const flat = new Builder();
  const plan: number[] = [];
  for (const shape of shapes) {
    const ring = cleanRing(shape.outline);
    if (ring.length < 3) continue;
    if (shape.top == null) {
      flat.walls(ring, 0, PAD_METRES);
      flat.cap(ring, PAD_METRES);
      continue;
    }
    const roof = shape.roof ? (shape.roofHeight ?? 0) : 0;
    const eaves = shape.top - roof;
    if (eaves > shape.base) solid.walls(ring, shape.base, eaves);
    if (roof > 0) solid.roof(ring, eaves, shape.top, shape.roof === "dome");
    else solid.cap(ring, shape.top);

    const middle = [0, 1].map((axis) => {
      const values = ring.map((point) => point[axis]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    });
    const reach = Math.max(...ring.map((point) => Math.hypot(point[0] - middle[0], point[1] - middle[1])));
    while (plan.length < solid.vertexCount * 3) plan.push(middle[0], -middle[1], reach);
  }
  const made = solid.build();
  made.setAttribute("plan", new THREE.Float32BufferAttribute(plan, 3));
  return { solid: made, flat: flat.build() };
}

/** A view cone lying at height 0: full colour at the window, clear at the far end. */
export function coneGeometry(points: Point[], color: THREE.Color, strength: number): THREE.BufferGeometry {
  const [apex, ...arc] = points;
  const position: number[] = [];
  const rgba: number[] = [];
  const push = ([x, n]: Point, alpha: number) => {
    position.push(x, 0, -n);
    rgba.push(color.r, color.g, color.b, alpha);
  };
  for (let i = 0; i < arc.length - 1; i++) {
    push(apex, strength);
    push(arc[i], 0);
    push(arc[i + 1], 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgba, 4));
  return geometry;
}
