import * as THREE from "three";

import { areasGeometry, offsetRing } from "@/shared/three/geometry";

import { creekTower, extraWater, marinaHotel, northBridge, footbridge, type Point } from "../data/artwork";
import { land, solids } from "../data/looks";
import type { Mood } from "./moods";
import { bathing, beaches, recorded, type Road, type Site } from "./site";
import type { Solids } from "./solids";

/** A band along a line, flat unless it has heights; `uv.x` runs from 0 to 1 across it. */
function ribbons(lines: { line: Point[]; width: number; heights?: number[] }[]): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  for (const { line, width, heights } of lines) {
    const points = heights ? line : line.filter((point, i) => i === 0 || Math.hypot(point[0] - line[i - 1][0], point[1] - line[i - 1][1]) > 0.2);
    if (points.length < 2) continue;
    const sides = points.map((point, i) => {
      const before = points[Math.max(0, i - 1)];
      const after = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      return [(-(after[1] - before[1]) / length) * (width / 2), ((after[0] - before[0]) / length) * (width / 2)] as Point;
    });
    for (let i = 0; i < points.length - 1; i++) {
      const at = (k: number, side: 1 | -1) => {
        position.push(points[k][0] + sides[k][0] * side, heights?.[k] ?? 0, -(points[k][1] + sides[k][1] * side));
        normal.push(0, 1, 0);
        uv.push(side > 0 ? 0 : 1, 0);
      };
      at(i, -1);
      at(i + 1, -1);
      at(i + 1, 1);
      at(i, -1);
      at(i + 1, 1);
      at(i, 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

const closed = (ring: Point[]) => [...ring, ring[0]];
const single = (rings: Point[][]) => rings.map((ring) => [ring]);

/** Shores near where people look get a stone edge and a promenade. */
const isNear = ([x, y]: Point) => x > -760 && x < 900 && y > -900 && y < 700;

/** The pieces of a shoreline that are close by. */
function nearShore(ring: Point[]): Point[][] {
  const parts: Point[][] = [];
  let part: Point[] = [];
  for (const point of closed(ring)) {
    if (isNear(point)) part.push(point);
    else {
      if (part.length > 1) parts.push(part);
      part = [];
    }
  }
  if (part.length > 1) parts.push(part);
  return parts;
}

/** All open water, as one flat mesh. */
export function waterGeometry(): THREE.BufferGeometry {
  return areasGeometry(single([...recorded.sea, ...recorded.water, ...extraWater]));
}

/**
 * Bare ground with lawns and planting growing over it in soft patches where
 * the district is landscaped, so it never reads as one flat colour.
 */
function plant(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLawn = { value: new THREE.Color(land.park) };
    shader.uniforms.uPaving = { value: new THREE.Color(land.paving) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPlace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = vec2(position.x, -position.z);");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform vec3 uLawn, uPaving;
        varying vec2 vPlace;
        float grain(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float patches(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float n = patches(vPlace * 0.021) * 0.6 + patches(vPlace * 0.067 + 9.0) * 0.4;
        float isle = 1.0 - smoothstep(430.0, 520.0, length((vPlace - vec2(-20.0, 0.0)) * vec2(1.0, 0.8)));
        float city = 1.0 - smoothstep(700.0, 1250.0, length(vPlace - vec2(880.0, -560.0)));
        float green = smoothstep(0.5, 0.58, n) * max(isle * 0.85, city * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaving, max(isle, city) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLawn * (0.82 + 0.36 * patches(vPlace * 0.3)), green);
        diffuseColor.rgb *= 0.94 + 0.12 * patches(vPlace * 0.011 + 4.0);`,
      );
  };
}

/** The island's promenade: its western shoreline, moved in from the water. */
export const promenade: Point[][] = recorded.sea.flatMap((ring) =>
  // The sea runs clockwise, so growing it moves the line onto the land.
  nearShore(offsetRing([...ring].reverse(), 9)).map((part) => part.filter(([x, y]) => x < 420 && y > -640 && y < 620)),
);

/** Behind the beach: the lagoons' shores moved inland, on the side away from the canal. */
export const boardwalk: Point[][] = bathing.map((ring) => {
  const line = offsetRing(ring, 21);
  const [x, y] = [line.reduce((sum, p) => sum + p[0], 0) / line.length, line.reduce((sum, p) => sum + p[1], 0) / line.length];
  const inland = line.map((p) => (p[0] - x) * 0.72 - (p[1] - y) * 0.69 > -4);
  // Start where the ring turns inland, so the line comes out in one piece.
  const start = inland.findIndex((is, i) => is && !inland.at(i - 1));
  return [...line.slice(start), ...line.slice(0, start)].filter((_, i) => inland[(start + i) % line.length]);
});

/**
 * Ground, planting beds, water and roads: flat layers drawn in order without
 * depth, so nothing flickers however far the camera is.
 */
export class Ground {
  readonly group = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly glow: THREE.ShaderMaterial;
  private readonly pool: THREE.MeshStandardMaterial;
  private readonly surfaces: THREE.MeshStandardMaterial[] = [];

  constructor(night: { value: number }) {
    const roads = recorded.roads.filter((road) => !road.bridge);
    const major = roads.filter((road) => !road.minor);

    const base = this.surface(land.ground, 1);
    plant(base);
    const plane = new THREE.CircleGeometry(16_000, 64).rotateX(-Math.PI / 2);
    this.layer(plane, base, -12);
    this.layer(areasGeometry(single([...recorded.parks])), this.surface(land.park, 1), -11);
    this.layer(this.plaza(), this.surface(land.paving, 1), -11);
    // The beach, the thin dam that keeps the lagoons apart from the canal, and a boardwalk behind the sand.
    this.layer(areasGeometry(single(beaches)), this.surface(land.sand, 1), -9);
    this.layer(ribbons(boardwalk.map((line) => ({ line, width: 6 }))), this.surface(solids.deck, 0.95), -8);
    // The water deepens from the shore in three steps.
    this.layer(areasGeometry(single(bathing)), this.surface(land.shallows, 0.2), -8);
    this.layer(areasGeometry(single(bathing.map((ring) => offsetRing(ring, -2.6)))), this.surface(land.lagoonEdge, 0.15), -7.5);
    this.pool = this.surface(land.lagoon, 0.12);
    this.layer(areasGeometry(single([...bathing.map((ring) => offsetRing(ring, -5.5)), marinaHotel.pool])), this.pool, -7);
    this.layer(ribbons(promenade.map((line) => ({ line, width: 11 }))), this.surface(land.paving, 0.9), -8);
    this.layer(
      ribbons(recorded.paths.filter((path) => !path.bridge).map(({ line }) => ({ line, width: 3.2 }))),
      this.surface(land.paving, 0.9),
      -7,
    );
    this.layer(ribbons(roads.map(({ line, width }) => ({ line, width: width + 2.4 }))), this.surface(land.paving, 0.95), -6);
    this.layer(ribbons(roads), this.surface(land.road, 0.9), -5);

    // Street light: a warm band over roads and promenades after dark.
    this.glow = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uNight: night },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying vec2 vUv;
        void main() {
          float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
          float light = across * across * 0.62 + smoothstep(0.62, 0.8, across) * 0.3;
          gl_FragColor = vec4(vec3(1.0, 0.46, 0.12) * light * smoothstep(0.1, 1.0, uNight), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.disposables.push(this.glow);
    this.layer(
      ribbons([
        ...major.map(({ line, width }) => ({ line, width: width * 3.4 })),
        ...promenade.map((line) => ({ line, width: 28 })),
        ...boardwalk.map((line) => ({ line, width: 26 })),
        ...bridgeGlow(),
      ]),
      this.glow,
      -4,
      false,
    );
  }

  private plaza(): THREE.BufferGeometry {
    const { at, plaza } = creekTower;
    const ring = Array.from({ length: 48 }, (_, i): Point => {
      const angle = (i / 48) * Math.PI * 2;
      return [at[0] + Math.cos(angle) * plaza, at[1] + Math.sin(angle) * plaza];
    });
    return areasGeometry(single([ring]));
  }

  private surface(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.4, depthWrite: false });
    this.disposables.push(material);
    this.surfaces.push(material);
    return material;
  }

  private layer(geometry: THREE.BufferGeometry, material: THREE.Material, order: number, shadows = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    this.disposables.push(geometry);
    this.group.add(mesh);
  }

  set(mood: Mood) {
    // Pools are lit from inside at night.
    this.pool.emissive.set(land.lagoon).multiplyScalar(0.1 + mood.night * 0.5);
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }
}

/** Where the road of a bridge runs, from its start (0) to its end (1), and in how many pieces to draw it. */
function span(line: Point[], height: number, rise = true) {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = lengths.at(-1)!;
  const steps = Math.max(2, Math.ceil(total / 16));
  const at = (s: number) => {
    const target = s * total;
    const i = Math.max(1, lengths.findIndex((length) => length >= target));
    const t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
      point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Point,
      side: [-(b[1] - a[1]) / length, (b[0] - a[0]) / length] as Point,
      y: rise ? 0.6 + height * Math.min(1, Math.sin(Math.PI * s) * 1.7) : height,
    };
  };
  return { at, steps };
}

/** Lamplight on the bridges: the same bands as on the streets, lifted to the decks. */
function bridgeGlow() {
  return [
    { line: northBridge, width: 34, height: NORTH_BRIDGE_HEIGHT, rise: false },
    ...bridgeLines()
      .filter((road) => !road.minor)
      .map((road) => ({ line: road.line, width: road.width + 4, height: BRIDGE_HEIGHT, rise: true })),
  ].map(({ line, width, height, rise }) => {
    const { at, steps } = span(line, height, rise);
    const stops = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
    return { line: stops.map((stop) => stop.point), width, heights: stops.map((stop) => stop.y + 0.4) };
  });
}

const BRIDGE_HEIGHT = 7;
const NORTH_BRIDGE_HEIGHT = 11;

/** A deck along a line, rising over the water between its ends. */
function deck(out: Solids, line: Point[], width: number, height: number, color: string, piers: number, rise = true) {
  const { at, steps } = span(line, height, rise);
  const edges = Array.from({ length: steps + 1 }, (_, i) => {
    const { point, side, y } = at(i / steps);
    const corner = (s: number, h: number) => [point[0] + side[0] * s, h, -(point[1] + side[1] * s)] as const;
    return { left: corner(width / 2, y), right: corner(-width / 2, y), leftLow: corner(width / 2, y - 1.6), rightLow: corner(-width / 2, y - 1.6), point, y };
  });
  for (let i = 0; i < steps; i++) {
    const [a, b] = [edges[i], edges[i + 1]];
    out.quad(a.right, b.right, b.left, a.left, { color });
    out.quad(a.rightLow, b.rightLow, b.right, a.right, { color: solids.concrete });
    out.quad(b.leftLow, a.leftLow, a.left, b.left, { color: solids.concrete });
    out.quad(a.leftLow, b.leftLow, b.rightLow, a.rightLow, { color: solids.concrete });
    if (piers > 0 && i % piers === 0 && i > 0) {
      out.round(a.point, [[1.5, 0], [1.5, a.y - 1.4]], 8, solids.concrete);
    }
  }
  return at;
}

/** Joins recorded bridge pieces that continue each other. */
function bridgeLines(): Road[] {
  const left = recorded.roads.filter((road) => road.bridge).map((road) => ({ ...road, line: [...road.line] }));
  for (let joined = true; joined; ) {
    joined = false;
    for (const road of left) {
      const next = left.findIndex(
        (other) => other !== road && Math.hypot(other.line[0][0] - road.line.at(-1)![0], other.line[0][1] - road.line.at(-1)![1]) < 1,
      );
      if (next === -1) continue;
      road.line.push(...left[next].line.slice(1));
      left.splice(next, 1);
      joined = true;
      break;
    }
  }
  return left;
}

/** Bridges, marina piers, quay walls and the Creek Tower. */
export function addStructures(out: Solids, site: Site) {
  for (const road of bridgeLines()) {
    const at = deck(out, road.line, road.width + 4, road.minor ? 3 : BRIDGE_HEIGHT, solids.asphalt, 3);
    const length = road.line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - road.line[i][0], p[1] - road.line[i][1]), 0);
    if (road.minor || length < 120) continue;
    // A low white arch along the outer edge, as in the pictures.
    const arch = Array.from({ length: 25 }, (_, i) => {
      const s = 0.14 + (i / 24) * 0.72;
      const { point, side, y } = at(s);
      const lean = road.width / 2 + 2.4;
      return { foot: [point[0] - side[0] * lean, y, -(point[1] - side[1] * lean)] as const, top: [point[0] - side[0] * lean, y + Math.sin((i / 24) * Math.PI) * 19, -(point[1] - side[1] * lean)] as const };
    });
    for (let i = 0; i < 24; i++) {
      out.beam(arch[i].top, arch[i + 1].top, 1.7, solids.white);
      if (i % 2 === 0 && i > 0) out.beam(arch[i].foot, arch[i].top, 0.35, solids.white);
    }
  }
  deck(out, northBridge, 34, NORTH_BRIDGE_HEIGHT, solids.asphalt, 3, false);

  // The footbridge, with its lattice.
  const over = deck(out, footbridge, 9, 6, solids.deck, 4);
  const rail = (s: number, side: 1 | -1, up: number) => {
    const { point, side: n, y } = over(s);
    return [point[0] + n[0] * 4.6 * side, y + up, -(point[1] + n[1] * 4.6 * side)] as const;
  };
  for (const side of [1, -1] as const) {
    for (let i = 2; i < 34; i++) {
      const [a, b] = [i / 36, (i + 1) / 36];
      out.beam(rail(a, side, 4.6), rail(b, side, 4.6), 0.4, solids.deck);
      out.beam(rail(a, side, i % 2 ? 0 : 4.6), rail(b, side, i % 2 ? 4.6 : 0), 0.3, solids.deck);
    }
  }

  // Quay edge.
  for (const ring of [...recorded.sea, ...recorded.water.filter((points) => points.some(isNear))]) {
    for (const part of nearShore(ring)) {
      for (let i = 0; i < part.length - 1; i++) {
        const [a, b] = [part[i], part[i + 1]];
        // The open mouths of the canal and the edge of the data have no quay.
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length > 150) continue;
        const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (site.sand.hits(x, y)) continue;
        const [nx, ny] = [(-(b[1] - a[1]) / length) * 4, ((b[0] - a[0]) / length) * 4];
        if (site.water.hits(x + nx, y + ny) && site.water.hits(x - nx, y - ny)) continue;
        out.beam([a[0], 0.5, -a[1]], [b[0], 0.5, -b[1]], 1.5, solids.white);
      }
    }
  }
  for (const pier of recorded.piers) {
    if (!pier.some(isNear)) continue;
    for (let i = 0; i < pier.length - 1; i++) {
      out.beam([pier[i][0], 0.4, -pier[i][1]], [pier[i + 1][0], 0.4, -pier[i + 1][1]], 2.4, solids.deck);
    }
  }

  const { at, height } = creekTower;
  out.round(at, [[34, 0], [19, 30], [13, 120], [10, 360], [9, 560], [13, 640], [15, 690], [12, 750], [5, 800], [1, height], [0.1, height + 1]], 20, solids.white);
}

/** The Creek Tower's net of cables: hair lines, so a cylinder each would be wasted. */
export function towerCables(): THREE.LineSegments {
  const { at, height, anchors } = creekTower;
  const position: number[] = [];
  const count = 72;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    for (const [reach, up, twist] of [[1, 0.74, 0.16], [1, 0.66, -0.16], [0.9, 0.52, 0.22]] as const) {
      const foot = angle + twist;
      position.push(at[0] + Math.cos(foot) * anchors * reach, 2, -(at[1] + Math.sin(foot) * anchors * reach));
      position.push(at[0] + Math.cos(angle) * 10, height * up, -(at[1] + Math.sin(angle) * 10));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  return new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({ color: solids.steel, transparent: true, opacity: 0.2, depthWrite: false }),
  );
}
