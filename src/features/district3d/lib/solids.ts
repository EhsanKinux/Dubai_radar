import * as THREE from "three";

import type { Point } from "../data/artwork";
import { lookNames, lookOf, type LookName } from "../data/looks";

type Vec3 = readonly [number, number, number];

/** A number list that grows without copying on every push. */
class Floats {
  private data = new Float32Array(1 << 16);
  length = 0;

  push(...values: number[]) {
    if (this.length + values.length > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data.set(values, this.length);
    this.length += values.length;
  }

  slice(): Float32Array {
    return this.data.slice(0, this.length);
  }
}

/** The material number of a solid piece without windows. */
const PLAIN = 255;
/** Walls meeting at less than this belong to one curved face. */
const FACE_ANGLE = Math.cos((24 * Math.PI) / 180);

const parsed = new Map<string, Vec3>();
function rgb(color: string): Vec3 {
  let value = parsed.get(color);
  if (!value) {
    const number = Number.parseInt(color.slice(1), 16);
    value = [(number >> 16) & 255, (number >> 8) & 255, number & 255];
    parsed.set(color, value);
  }
  return value;
}

export interface Tint {
  color: string;
  /** Windows of this look; none for a plain solid. */
  look?: LookName;
  /** Between 0 and 1: which windows are lit differs by it. */
  seed?: number;
}

/**
 * Collects every wall, slab, rib and roof of the district into one mesh, so
 * the whole city is a single draw call. `x` points east, `y` up, `z` south.
 *
 * Next to position and normal each corner carries: `uv` (metres along the
 * wall and above its foot), `skin` (colour and look) and `edge` (metres to
 * either end of the face and to its top, and a seed), from which the material
 * draws frames and windows.
 */
export class Solids {
  private readonly position = new Floats();
  private readonly normal = new Floats();
  private readonly uv = new Floats();
  private readonly skin = new Floats();
  private readonly edge = new Floats();

  get triangles(): number {
    return this.position.length / 9;
  }

  private corner(p: Vec3, n: Vec3, tint: Tint, uv: readonly [number, number] = [0, 0], edge: Vec3 = [0, 0, 0]) {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    const [r, g, b] = rgb(tint.color);
    this.skin.push(r, g, b, tint.look ? lookNames.indexOf(tint.look) : PLAIN);
    this.edge.push(edge[0], edge[1], edge[2], tint.seed ?? 0);
  }

  /** A flat triangle facing the way its corners turn anticlockwise. */
  triangle(a: Vec3, b: Vec3, c: Vec3, tint: Tint) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-6) return;
    const normal: Vec3 = [n[0] / length, n[1] / length, n[2] / length];
    for (const point of [a, b, c]) this.corner(point, normal, tint);
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, tint: Tint) {
    this.triangle(a, b, c, tint);
    this.triangle(a, c, d, tint);
  }

  /** Walls of an anticlockwise ring from `foot` up to `top`, which may slope. */
  walls(ring: Point[], foot: number, top: number | ((point: Point) => number), tint: Tint) {
    const count = ring.length;
    const topOf = typeof top === "number" ? () => top : top;
    const sides = ring.map(([x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % count];
      const length = Math.hypot(x2 - x1, y2 - y1) || 1;
      return { length, n: [(y2 - y1) / length, -(x2 - x1) / length] as Point };
    });
    const smooth = (a: number, b: number) => sides[a].n[0] * sides[b].n[0] + sides[a].n[1] * sides[b].n[1] > FACE_ANGLE;
    // Start at a sharp corner, so a face is not cut in two.
    let start = 0;
    while (start < count && smooth(start, (start + count - 1) % count)) start++;
    start %= count;
    for (let i = 0; i < count; ) {
      let run = 1;
      while (i + run < count && smooth((start + i + run - 1) % count, (start + i + run) % count)) run++;
      let total = 0;
      for (let k = 0; k < run; k++) total += sides[(start + i + k) % count].length;
      let along = 0;
      for (let k = 0; k < run; k++) {
        const index = (start + i + k) % count;
        const a = ring[index];
        const b = ring[(index + 1) % count];
        const { length, n } = sides[index];
        const [ta, tb] = [topOf(a), topOf(b)];
        const normal: Vec3 = [n[0], 0, -n[1]];
        const at = (p: Point, y: number, u: number, t: number) =>
          this.corner([p[0], y, -p[1]], normal, tint, [u, y - foot], [u, total - u, t - y]);
        const [u1, u2] = [along, along + length];
        at(a, foot, u1, ta);
        at(b, foot, u2, tb);
        at(b, tb, u2, tb);
        at(a, foot, u1, ta);
        at(b, tb, u2, tb);
        at(a, ta, u1, ta);
        along += length;
      }
      i += run;
    }
  }

  /** A lid over a ring, flat or sloping, facing up (or down). */
  lid(ring: Point[], height: number | ((point: Point) => number), color: string, down = false) {
    const heightOf = typeof height === "number" ? () => height : height;
    const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const [i, j, k] of faces) {
      const [a, b, c] = [ring[i], ring[j], ring[k]].map((p): Vec3 => [p[0], heightOf(p), -p[1]]);
      if (down) this.triangle(a, c, b, { color });
      else this.triangle(a, b, c, { color });
    }
  }

  /** Walls and lid of a plain block. */
  block(ring: Point[], foot: number, top: number, color: string) {
    this.walls(ring, foot, top, { color });
    this.lid(ring, top, color);
  }

  /** A beam of `width` from one point in space to another. */
  beam(from: Vec3, to: Vec3, width: number, color: string) {
    const direction = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
    const side = new THREE.Vector3().crossVectors(direction, Math.abs(direction.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, direction);
    const ring = (point: Vec3) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, u]): Vec3 => [
        point[0] + (side.x * s + up.x * u) * (width / 2),
        point[1] + (side.y * s + up.y * u) * (width / 2),
        point[2] + (side.z * s + up.z * u) * (width / 2),
      ]);
    const [a, b] = [ring(from), ring(to)];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      this.quad(a[next], a[i], b[i], b[next], { color });
    }
  }

  /** A round shape from a list of `[radius, height]`. */
  round(at: Point, profile: [number, number][], sides: number, color: string) {
    for (let level = 0; level < profile.length - 1; level++) {
      const [r1, y1] = profile[level];
      const [r2, y2] = profile[level + 1];
      for (let i = 0; i < sides; i++) {
        const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
        const point = (r: number, angle: number, y: number): Vec3 => [at[0] + Math.cos(angle) * r, y, -(at[1] + Math.sin(angle) * r)];
        this.quad(point(r1, a, y1), point(r1, b, y1), point(r2, b, y2), point(r2, a, y2), { color });
      }
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const pack = (source: Floats, scale: number, into: Int8Array | Uint8Array, stride: number) => {
      const values = source.slice();
      const from = values.length / (into.length / 4);
      for (let i = 0, o = 0; i < values.length; i += from, o += 4) {
        for (let k = 0; k < stride; k++) into[o + k] = Math.round(values[i + k] * scale);
      }
      return into;
    };
    const count = this.position.length / 3;
    geometry.setAttribute("position", new THREE.BufferAttribute(this.position.slice(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(pack(this.normal, 127, new Int8Array(count * 4), 3), 4, true));
    geometry.setAttribute("uv", new THREE.BufferAttribute(this.uv.slice(), 2));
    geometry.setAttribute("skin", new THREE.BufferAttribute(pack(this.skin, 1, new Uint8Array(count * 4), 4), 4));
    geometry.setAttribute("edge", new THREE.BufferAttribute(this.edge.slice(), 4));
    return geometry;
  }
}

/** Shared between materials, so one change relights everything. */
export interface Glow {
  night: { value: number };
}

/**
 * The one material of all buildings: stone, frames and windows are worked out
 * per pixel from the look's numbers, so they stay sharp up close and turn
 * into an even tone far away instead of flickering.
 */
export function facadeMaterial(glow: Glow): THREE.MeshStandardMaterial {
  const looks = lookNames.map(lookOf);
  const colors = (pick: (look: ReturnType<typeof lookOf>) => string) => looks.map((look) => new THREE.Color(pick(look)));
  const uniforms = {
    uNight: glow.night,
    uInner: { value: colors((look) => look.inner) },
    uGlass: { value: colors((look) => look.glass) },
    uGrid: { value: looks.map((look) => new THREE.Vector4(look.bay, look.floor, look.window[0], look.window[1])) },
    uFrame: { value: looks.map((look) => new THREE.Vector4(look.frame[0], look.frame[1], look.lit, 0)) },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        attribute vec4 skin;
        attribute vec4 edge;
        varying vec3 vWall;
        varying vec2 vMetres;
        varying vec4 vEdge;
        flat varying int vLook;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        vWall = pow(skin.rgb / 255.0, vec3(2.2));
        vMetres = uv;
        vEdge = edge;
        vLook = int(skin.a + 0.5);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        #define LOOKS ${looks.length}
        uniform float uNight;
        uniform vec3 uInner[LOOKS];
        uniform vec3 uGlass[LOOKS];
        uniform vec4 uGrid[LOOKS];
        uniform vec4 uFrame[LOOKS];
        varying vec3 vWall;
        varying vec2 vMetres;
        varying vec4 vEdge;
        flat varying int vLook;
        // Share of a pixel of width w covered by stripes of width d, one per unit.
        vec2 stripes(vec2 x, vec2 d, vec2 w) {
          vec2 a = x - 0.5 + d * 0.5 - w * 0.5;
          vec2 b = a + w;
          return clamp((floor(b) * d + min(fract(b), d) - floor(a) * d - min(fract(a), d)) / w, 0.0, 1.0);
        }
        float hash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float pane = 0.0;
        vec3 lamps = vec3(0.0);
        diffuseColor.rgb = vWall;
        if (vLook < LOOKS) {
          vec4 grid = uGrid[vLook];
          vec4 frame = uFrame[vLook];
          float side = min(vEdge.x, vEdge.y);
          vec2 soft = max(vec2(fwidth(side), fwidth(vEdge.z)), 0.02);
          float inner = smoothstep(frame.x - soft.x, frame.x + soft.x, side + step(frame.x, 0.01) * 9.0);
          float below = smoothstep(frame.y - soft.y, frame.y + soft.y, vEdge.z);
          vec2 cell = vMetres / grid.xy;
          vec2 width = max(fwidth(cell), vec2(1e-4));
          vec2 open = grid.zw * mix(vec2(0.55, 0.78), vec2(1.0), inner);
          vec2 cover = stripes(cell, open, width);
          pane = cover.x * cover.y * below;
          vec3 wall = mix(vWall, uInner[vLook], inner * below);
          // A soft line of shade under every floor.
          wall *= 1.0 - 0.16 * stripes(vec2(cell.y + 0.5), vec2(0.12), vec2(width.y)).x * inner * below;
          // Rooms are darker towards the ceiling, and no two panes are alike.
          float far = smoothstep(0.35, 1.1, max(width.x, width.y));
          vec2 room = floor(cell);
          float dieA = hash(room + vEdge.w * 91.0);
          vec3 glass = uGlass[vLook] * mix(0.78 + 0.5 * dieA, 1.0, far);
          glass *= mix(1.0 - 0.35 * smoothstep(0.55, 0.9, fract(cell.y)), 0.92, far);
          diffuseColor.rgb = mix(wall, glass, pane);
          float dieB = hash(room.yx + vEdge.w * 57.0 + 3.7);
          float lit = mix(step(1.0 - frame.z, dieB), frame.z, far);
          vec3 lamp = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.86, 0.66), dieA);
          // Street light climbing the lowest floors.
          vec3 street = vec3(1.0, 0.56, 0.2) * wall * exp(-vMetres.y / 8.0) * 0.5 * uNight * (1.0 - pane);
          lamps = street + lamp * pane * lit * (0.5 + 0.9 * mix(dieA, 0.5, far)) * uNight;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.14, pane);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.55, pane);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += lamps * 1.5;`,
      );
  };
  return material;
}
