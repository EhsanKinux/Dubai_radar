import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { offsetRing } from "@/shared/three/geometry";

import { marina, marinaHotel, type Point } from "../data/artwork";
import { land } from "../data/looks";
import { boardwalk, promenade } from "./ground";
import { bathing, contains, dice, recorded, type Site } from "./site";

/** Small things on this layer are left out of the water's mirror, where nobody would see them. */
export const NOT_MIRRORED = 1;

/** Where one tree, boat or car stands, and how it is turned and sized. */
interface Stand {
  x: number;
  y: number;
  turn: number;
  size: number;
}

/** A shape in one colour, ready to merge with others. */
function tinted(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute("uv");
  const { r, g, b } = new THREE.Color(color);
  const count = plain.getAttribute("position").count;
  plain.setAttribute("color", new THREE.Float32BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return plain;
}

/** A date palm: a slim trunk and drooping fronds, few enough triangles to plant a thousand. */
function palmGeometry(): THREE.BufferGeometry {
  const trunk = tinted(new THREE.CylinderGeometry(0.2, 0.34, 7.4, 5, 1, true).translate(0, 3.7, 0), land.trunk);
  const position: number[] = [];
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const angle = (i / fronds) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const lift = i % 2 ? 1.5 : 0.7;
    const at = (out: number, side: number, up: number): [number, number, number] => [c * out - s * side, 7.3 + up, s * out + c * side];
    const spine = [at(0, 0, 0), at(1.7, 0, lift), at(3.5, 0, lift - 1.7)];
    for (const side of [0.62, -0.62]) {
      const edge = at(1.8, side, lift - 0.45);
      const [a, b] = side > 0 ? [edge, spine[1]] : [spine[1], edge];
      position.push(...spine[0], ...a, ...b, ...spine[2], ...b, ...a);
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  leaves.computeVertexNormals();
  // Light from above on every leaf, whichever way it bends.
  const normal = leaves.getAttribute("normal");
  for (let i = 0; i < normal.count; i++) {
    const n = new THREE.Vector3(normal.getX(i), Math.abs(normal.getY(i)) + 0.6, normal.getZ(i)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return mergeGeometries([trunk, tinted(leaves, land.palm)]);
}

function treeGeometry(color: string, detail = 1): THREE.BufferGeometry {
  const crown = new THREE.IcosahedronGeometry(2.6, detail).scale(1, 0.82, 1).translate(0, 3.5, 0);
  return mergeGeometries([
    tinted(crown, color),
    tinted(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 5, 1, true).translate(0, 1.1, 0), land.trunk),
  ]);
}

/** A hull drawn from its deck outline, pointed at the bow, with a cabin. */
function yachtGeometry(): THREE.BufferGeometry {
  const hull = new THREE.Shape([[-6, -1.7], [2, -1.8], [6.4, 0], [2, 1.8], [-6, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.ExtrudeGeometry(hull, { depth: 1.5, bevelEnabled: false }).rotateX(-Math.PI / 2);
  return mergeGeometries([
    tinted(body, land.hull),
    tinted(new THREE.BoxGeometry(5.4, 0.8, 2.6).translate(-1.4, 1.9, 0), land.cabin),
    tinted(new THREE.BoxGeometry(4.4, 0.35, 2.7).translate(-1.6, 2.45, 0), land.hull),
  ]);
}

function sailGeometry(): THREE.BufferGeometry {
  const sail = (points: number[][]) => {
    const geometry = new THREE.BufferGeometry();
    const [a, b, c] = points;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3));
    geometry.computeVertexNormals();
    return tinted(geometry, land.hull);
  };
  return mergeGeometries([
    yachtGeometry(),
    tinted(new THREE.CylinderGeometry(0.1, 0.14, 17, 5).translate(0.4, 9, 0), land.hull),
    sail([[0.1, 2.6, 0], [0.1, 17, 0], [-5.6, 2.8, 0.7]]),
    sail([[0.8, 2.6, 0], [6.2, 1.8, -0.3], [0.8, 15.4, 0]]),
  ]);
}

function carGeometry(): THREE.BufferGeometry {
  const plain = (geometry: THREE.BufferGeometry, color: string) => tinted(geometry, color);
  return mergeGeometries([
    plain(new THREE.BoxGeometry(4.4, 0.9, 1.9).translate(0, 0.75, 0), "#ffffff"),
    plain(new THREE.BoxGeometry(2.3, 0.7, 1.7).translate(-0.2, 1.5, 0), land.cabin),
  ]);
}

function umbrellaGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    tinted(new THREE.ConeGeometry(1.7, 0.8, 8, 1, true).translate(0, 2.7, 0), "#ffffff"),
    tinted(new THREE.BoxGeometry(2, 0.35, 0.8).translate(1.6, 0.4, 0), "#ffffff"),
  ]);
}

/** Points every `every` metres along a line, with its direction. */
function* walk(line: Point[], every: number, start = every / 2) {
  let left = start;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dy] = [(b[0] - a[0]) / (length || 1), (b[1] - a[1]) / (length || 1)];
    while (left <= length) {
      yield { x: a[0] + dx * left, y: a[1] + dy * left, dx, dy };
      left += every;
    }
    left -= length;
  }
}

/** Trees, boats, cars and sun shades: small repeated shapes that make the place read at human size. */
export class Life {
  readonly group = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 });
  private readonly leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  private readonly shine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, envMapIntensity: 0.8 });

  constructor(site: Site) {
    this.disposables.push(this.matte, this.leaf, this.shine);
    this.plant(site);
    this.sail(site);
    this.drive();
    this.sunbathe(site);
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material, stands: Stand[], shadow: boolean, tints?: string[], mirrored = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, stands.length);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    const turn = new THREE.Quaternion();
    stands.forEach(({ x, y, turn: angle, size }, i) => {
      matrix.compose(new THREE.Vector3(x, 0, -y), turn.setFromAxisAngle(up, angle), new THREE.Vector3(size, size, size));
      mesh.setMatrixAt(i, matrix);
      if (tints) mesh.setColorAt(i, color.set(tints[i % tints.length]));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = false;
    if (!mirrored) mesh.layers.set(NOT_MIRRORED);
    mesh.computeBoundingSphere();
    this.disposables.push(geometry, mesh);
    this.group.add(mesh);
  }

  private plant(site: Site) {
    const roll = dice(5);
    const palms: Stand[] = [];
    const trees: Stand[] = [];
    const wild: Stand[] = [];
    const free = (x: number, y: number) => site.isFree(x, y);
    const put = (list: Stand[], x: number, y: number, small: number, big: number) => {
      if (free(x, y)) list.push({ x, y, turn: roll() * 6.3, size: small + roll() * (big - small) });
    };
    // Two rows along the promenade.
    for (const line of promenade) {
      for (const { x, y, dx, dy } of walk(line, 11)) {
        put(palms, x - dy * 4, y + dx * 4, 0.9, 1.25);
        put(palms, x + dy * 5, y - dx * 5, 0.9, 1.25);
      }
    }
    // Street trees; the wide middle of double roads gets them from both sides.
    for (const road of recorded.roads) {
      if (road.bridge || road.minor || Math.hypot(...road.line[0]) > 1250) continue;
      const inside = Math.hypot(road.line[0][0] - 300, road.line[0][1] + 150) < 800;
      for (const { x, y, dx, dy } of walk(road.line, inside ? 10 : 16)) {
        for (const side of [1, -1]) {
          for (const away of inside ? [road.width / 2 + 3.5, road.width / 2 + 11] : [road.width / 2 + 4]) {
            put(roll() > 0.4 ? trees : palms, x - dy * away * side, y + dx * away * side, 0.75, 1.25);
          }
        }
      }
    }
    // Lagoon edges, and gardens between the Creek Beach blocks.
    for (const line of boardwalk) {
      for (const { x, y, dx, dy } of walk(line, 6)) {
        put(palms, x + dy * 5 + roll() * 3, y - dx * 5 + roll() * 3, 0.95, 1.4);
        put(roll() > 0.5 ? palms : trees, x + dy * 13 + roll() * 5, y - dx * 13 + roll() * 5, 0.8, 1.25);
        if (roll() > 0.6) put(palms, x - dy * 5, y + dx * 5, 0.9, 1.2);
      }
    }
    for (let i = 0; i < 3_600; i++) {
      const [x, y] = [200 + roll() * 640, -640 + roll() * 600];
      if (site.blocks.some((block) => block.place === "beach" && Math.hypot(block.ring[0][0] - x, block.ring[0][1] - y) < 46)) {
        put(roll() > 0.5 ? palms : trees, x, y, 0.65, 1.05);
      }
    }
    // Parks.
    for (const ring of recorded.parks) {
      const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) > 700) continue;
      const count = Math.min(260, ((x1 - x0) * (y1 - y0)) / 170);
      for (let i = 0; i < count; i++) {
        const [x, y] = [x0 + roll() * (x1 - x0), y0 + roll() * (y1 - y0)];
        // The round lawn in the middle stays open.
        if (Math.hypot(x - 62, y - 178) > 62 && contains(ring, x, y)) put(trees, x, y, 0.7, 1.25);
      }
    }
    // Gardens of the marina hotel.
    for (let i = 0; i < 90; i++) {
      const [angle, reach] = [roll() * 6.3, 20 + roll() * 95];
      put(palms, marinaHotel.middle[0] + Math.cos(angle) * reach, marinaHotel.middle[1] + Math.sin(angle) * reach, 0.8, 1.15);
    }
    // Planting among the towers across the road.
    for (let i = 0; i < 420; i++) {
      const [x, y] = [500 + roll() * 850, -1200 + roll() * 1200];
      const count = 3 + Math.floor(roll() * 7);
      for (let k = 0; k < count; k++) put(roll() > 0.25 ? trees : palms, x + (roll() - 0.5) * 34, y + (roll() - 0.5) * 34, 0.8, 1.45);
    }
    // And between the island's towers.
    for (let i = 0; i < 900; i++) put(roll() > 0.4 ? trees : palms, -330 + roll() * 720, -420 + roll() * 900, 0.7, 1.2);
    // Mangroves along the southern shore.
    for (let i = 0; i < 2_600; i++) {
      const along = roll();
      const back = roll() ** 1.4 * 330;
      const [x, y] = [30 - along * 900 + back * 0.55, -735 - along * 560 - back * 0.84];
      if (skipsClearing(x, y)) continue;
      put(wild, x, y, 1.3, 2.6);
    }
    this.add(palmGeometry(), this.leaf, palms, true, ["#ffffff", "#e8f2d8", "#d8e6c4"]);
    this.add(treeGeometry(land.tree), this.matte, trees, true, ["#ffffff", "#dfeccb", "#c9dcb4", "#eee7c4"]);
    this.add(treeGeometry(land.mangrove, 0), this.matte, wild, false, ["#ffffff", "#d6e6c6", "#bcd2aa"], false);
  }

  private sail(site: Site) {
    const roll = dice(3);
    const yachts: Stand[] = [];
    for (const x of marina.fingers) {
      for (const [from, to] of marina.rows) {
        for (let y = Math.min(from, to) + 5; y < Math.max(from, to); y += 8.5) {
          for (const side of [1, -1]) {
            if (roll() < 0.12) continue;
            yachts.push({ x: x + side * 15, y, turn: side > 0 ? 0 : Math.PI, size: 0.85 + roll() * 0.55 });
          }
        }
      }
    }
    // Out on the creek.
    for (const [x, y, turn, size] of [
      [-520, -190, 2.1, 2.6], [-640, -40, 0.7, 1.7], [-560, 260, 1.2, 1.5], [-760, -330, 2.6, 1.6], [-430, -470, 0.4, 1.5], [-880, 180, 1.9, 2.1],
      [-200, 760, 0.2, 1.8], [160, 700, 2.9, 1.5], [232, -330, 1.1, 1], [330, -160, 0.85, 0.9], [120, -560, 0.6, 1.2], [-120, -760, 0.5, 1.6], [-404, 20, 1.3, 2.3],
    ]) if (site.isOpenWater(x, y, 12)) yachts.push({ x, y, turn, size });
    this.add(yachtGeometry(), this.shine, yachts, true);
    this.add(
      sailGeometry(),
      this.shine,
      [[-700, -210, 1.4], [-590, 120, 2.2], [-480, 640, 0.6], [-960, -120, 1.1], [-300, -640, 2.7]].map(([x, y, turn]) => ({ x, y, turn, size: 1.5 })),
      true,
    );
  }

  private drive() {
    const roll = dice(17);
    const cars: Stand[] = [];
    for (const road of recorded.roads) {
      if (road.bridge || road.minor || road.width < 8 || Math.hypot(...road.line[0]) > 1500) continue;
      for (const { x, y, dx, dy } of walk(road.line, 34, 8 + roll() * 20)) {
        if (roll() < 0.35) continue;
        const lane = (roll() > 0.5 ? 1 : -1) * road.width * 0.22;
        cars.push({ x: x - dy * lane, y: y + dx * lane, turn: Math.atan2(dy, dx), size: 1 });
      }
    }
    this.add(carGeometry(), this.shine, cars, false, ["#ffffff", "#f2f2ef", "#2f3338", "#b9bec2", "#8d2f2a", "#33506e", "#e6e0d2"], false);
  }

  private sunbathe(site: Site) {
    const roll = dice(23);
    const shades: Stand[] = [];
    for (const ring of bathing) {
      for (const away of [6.5, 11]) {
        const shore = offsetRing(ring, away);
        for (const { x, y } of walk([...shore, shore[0]], 4.6)) {
          // The land side only; the canal side is a thin dam.
          if (!site.isFree(x, y) || roll() < 0.3) continue;
          shades.push({ x, y, turn: roll() * 6.3, size: 0.85 + roll() * 0.3 });
        }
      }
    }
    this.add(umbrellaGeometry(), this.matte, shades, true, ["#ffffff", "#7fa9d8", "#ffffff", "#f3d9a8"], false);
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }
}

/** Winding clearings that break up the mangroves. */
function skipsClearing(x: number, y: number): boolean {
  return Math.sin(x * 0.021 + Math.sin(y * 0.013) * 2.2) > 0.72;
}
