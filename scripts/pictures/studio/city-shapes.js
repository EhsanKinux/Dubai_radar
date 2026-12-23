/** The shapes of the city, from the files that `data.mjs` makes. East is x, north is -z, up is y. */
import * as THREE from "three";

/** What a surface is made of. `city-light.js` knows these by the same names, in capitals. */
export const MADE_OF = {
  wall: 0,
  roof: 1,
  low: 2,
  slope: 3,
  road: 4,
  park: 5,
  water: 6,
  land: 7,
  turning: 8,
  rim: 9,
  spoke: 10,
};

/** Metres across a road, with its lanes in both directions. */
const ROAD_WIDTH = { motorway: 34, trunk: 26, primary: 18, secondary: 13, tertiary: 9 };
/** Metres from one street lamp to the next, and how bright they are. */
const ROAD_LAMPS = {
  motorway: [38, 1],
  trunk: [38, 1],
  primary: [52, 0.6],
  secondary: [52, 0.6],
  tertiary: [70, 0.35],
};

/** Chance that is the same each time, so that a picture drawn again looks the same. */
function chanceOf(number) {
  const value = Math.sin(number * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Triangles, corner by corner; room for more is made as they come. */
class Surface {
  position = new Float32Array(300_000);
  normal = new Int8Array(300_000);
  /** Metres along the wall and above the ground, for windows and floors. */
  wall = new Float32Array(200_000);
  /** Chance, height and material of the building the corner belongs to. */
  about = new Float32Array(300_000);
  count = 0;

  add([x, y, z], [nx, ny, nz], along, up, chance, height, madeOf) {
    if ((this.count + 1) * 3 > this.position.length) this.grow();
    const corner = this.count++;
    this.position.set([x, y, z], corner * 3);
    this.normal.set([nx * 127, ny * 127, nz * 127], corner * 3);
    this.wall.set([along, up], corner * 2);
    this.about.set([chance, height, madeOf], corner * 3);
  }

  grow() {
    for (const name of ["position", "normal", "wall", "about"]) {
      const larger = new this[name].constructor(this[name].length * 2);
      larger.set(this[name]);
      this[name] = larger;
    }
  }

  geometry() {
    const { count } = this;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.position.slice(0, count * 3), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(this.normal.slice(0, count * 3), 3, true));
    geometry.setAttribute("wall", new THREE.BufferAttribute(this.wall.slice(0, count * 2), 2));
    geometry.setAttribute("about", new THREE.BufferAttribute(this.about.slice(0, count * 3), 3));
    return geometry;
  }
}

/** Twice the area; above zero when the ring runs against the clock. */
const signedArea = (ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [fromX, fromY] = ring.at(i - 1);
    return sum + fromX * y - x * fromY;
  }, 0);

/** The rings of a polygon without the last point, which repeats the first. */
const openRings = (polygon) => polygon.map((ring) => ring.slice(0, -1)).filter((ring) => ring.length > 2);

/** A polygon laid flat at a height, cut into triangles. */
function lay(surface, rings, height, chance, tall, madeOf) {
  const [outer, ...holes] = rings.map((ring) => ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const points = rings.flat();
  for (const triangle of THREE.ShapeUtils.triangulateShape(outer, holes))
    for (const i of triangle) {
      const [x, y] = points[i];
      surface.add([x, height, -y], [0, 1, 0], x, y, chance, tall, madeOf);
    }
}

/** A dome or an onion goes up in six rounds, every other roof straight to its middle. */
function slopeRoof(surface, ring, from, height, round, chance, tall, madeOf) {
  const middleX = ring.reduce((sum, [x]) => sum + x, 0) / ring.length;
  const middleY = ring.reduce((sum, [, y]) => sum + y, 0) / ring.length;
  const steps = round ? 6 : 1;
  const shape = (t) => (round ? [Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)] : [1 - t, t]);
  const point = ([x, y], [width, up]) => [
    middleX + (x - middleX) * width,
    from + height * up,
    -(middleY + (y - middleY) * width),
  ];
  for (let step = 0; step < steps; step++) {
    const lower = shape(step / steps);
    const upper = shape((step + 1) / steps);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [p, q, r, s] = [point(a, lower), point(b, lower), point(b, upper), point(a, upper)];
      const normal = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])
        .cross(new THREE.Vector3(s[0] - p[0], s[1] - p[1], s[2] - p[2]))
        .normalize()
        .toArray();
      for (const corner of [p, q, r, p, r, s])
        surface.add(corner, normal, 0, corner[1], chance, tall, madeOf);
    });
  }
}

/** A building, or one part of it: its outline from one height up to another, and its roof. */
function raise(surface, polygon, from, to, { chance, madeOf = MADE_OF.wall, roof = "", roofHeight = 0 }) {
  const rings = openRings(polygon);
  if (!rings.length) return;
  // Outlines run against the clock and holes with it, so that every wall faces out.
  rings.forEach((ring, i) => {
    if (signedArea(ring) > 0 !== (i === 0)) ring.reverse();
  });
  const sloped = roof && roofHeight > 0;
  const top = sloped ? Math.max(from, to - roofHeight) : to;
  const tall = to - from;
  for (const ring of rings) {
    let along = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [east, north] = [b[0] - a[0], b[1] - a[1]];
      const length = Math.hypot(east, north);
      if (length < 0.05) return;
      const normal = [north / length, 0, east / length];
      const corner = ([x, y], height, at) =>
        surface.add([x, height, -y], normal, at, height, chance, tall, madeOf);
      corner(a, from, along);
      corner(b, from, along + length);
      corner(b, top, along + length);
      corner(a, from, along);
      corner(b, top, along + length);
      corner(a, top, along);
      along += length;
    });
  }
  if (!sloped) return lay(surface, rings, to, chance, tall, MADE_OF.roof);
  const round = roof === "dome" || roof === "onion";
  slopeRoof(surface, rings[0], top, roofHeight, round, chance, tall, MADE_OF.slope);
}

/** Buildings with a recorded height or number of floors. */
function addBuildings(surface, rows, seen, without) {
  for (const row of rows) {
    const [height, from, roof, roofHeight, hasParts, isPart, outline] = row.split(";");
    // A building drawn in parts has an outline of its own as well: the parts are better.
    if (!outline || (hasParts === "1" && isPart === "0")) continue;
    const coordinates = JSON.parse(outline);
    for (const polygon of Array.isArray(coordinates[0][0][0]) ? coordinates : [coordinates]) {
      const [x, y] = polygon[0][0];
      if (!seen(x, y, 200) || without.some(([wx, wy, near]) => Math.hypot(x - wx, y - wy) < near)) continue;
      if (height - from < 0.5) continue;
      raise(surface, polygon, Number(from), Number(height), {
        chance: chanceOf(Math.round(x) + Math.round(y) * 0.37),
        roof: roof === "flat" ? "" : roof,
        roofHeight: Number(roofHeight),
      });
    }
  }
}

/** One storey of the turning tower: its outline, turned a little further than the one below. */
export function turnedOutline({ outline, middle: [x, y], floors, turn }, floor) {
  const angle = (((-turn * floor) / floors) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return outline.map(([px, py]) => [
    x + (px - x) * cos - (py - y) * sin,
    y + (px - x) * sin + (py - y) * cos,
  ]);
}

function addTurningTower(surface, tower) {
  const storey = tower.height / tower.floors;
  for (let floor = 0; floor < tower.floors; floor++) {
    const ring = turnedOutline(tower, floor);
    raise(surface, [[...ring, ring[0]]], floor * storey, (floor + 1) * storey, {
      chance: 0.37,
      madeOf: MADE_OF.turning,
    });
  }
}

/** Ain Dubai, the wheel beside the sea: 250 metres high. Its place and size are public; the rest is a sketch. */
function addWheel(surface, [x, y, facing]) {
  const radius = 121;
  const hubHeight = 129;
  const [acrossX, acrossY] = [Math.cos(facing), Math.sin(facing)];
  const bar = (from, to, thick, madeOf) => {
    const along = new THREE.Vector3().subVectors(to, from).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(along);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize().multiplyScalar(thick);
    const up = new THREE.Vector3().crossVectors(along, side).normalize().multiplyScalar(thick);
    const edges = [side, up, side.clone().negate(), up.clone().negate()];
    edges.forEach((edge, i) => {
      const next = edges[(i + 1) % 4];
      const normal = edge.clone().add(next).normalize().toArray();
      const face = [
        from.clone().add(edge),
        to.clone().add(edge),
        to.clone().add(next),
        from.clone().add(next),
      ];
      for (const i of [0, 1, 2, 0, 2, 3]) surface.add(face[i].toArray(), normal, 0, 0, 0.5, 250, madeOf);
    });
  };
  /** So far from the hub, at that angle, and so far to the side of the wheel. */
  const point = (far, angle, aside = 0) =>
    new THREE.Vector3(
      x + Math.cos(angle) * far * acrossX - acrossY * aside,
      hubHeight + Math.sin(angle) * far,
      -(y + Math.cos(angle) * far * acrossY + acrossX * aside),
    );
  const round = (i, of) => (i / of) * Math.PI * 2;
  const hub = point(0, 0);
  for (const aside of [-7, 7])
    for (let i = 0; i < 72; i++) {
      bar(point(radius, round(i, 72), aside), point(radius, round(i + 1, 72), aside), 2.2, MADE_OF.rim);
      if (i % 6 === 0) bar(point(radius, round(i, 72), aside), hub, 0.8, MADE_OF.spoke);
    }
  for (let i = 0; i < 48; i++)
    bar(point(radius + 5, round(i, 48), -5), point(radius + 5, round(i, 48), 5), 2.6, MADE_OF.rim);
  for (const leg of [-62, 62])
    for (const aside of [-26, 26])
      bar(
        hub,
        new THREE.Vector3(x + leg * acrossX - acrossY * aside, 0, -(y + leg * acrossY + acrossX * aside)),
        3.4,
        MADE_OF.spoke,
      );
}

/** Roads as strips on the ground, and the lamps along them: x, y, z and how bright. */
function addRoads(surface, roads, seen) {
  const lamps = [];
  for (const [kind, points] of roads)
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      if (!seen(ax, ay, 300) && !seen(bx, by, 300)) continue;
      const [east, north] = [bx - ax, by - ay];
      const length = Math.hypot(east, north);
      if (length < 1) continue;
      const width = ROAD_WIDTH[kind];
      const [sideX, sideY] = [((-north / length) * width) / 2, ((east / length) * width) / 2];
      const [a, b, c, d] = [
        [ax + sideX, ay + sideY],
        [ax - sideX, ay - sideY],
        [bx - sideX, by - sideY],
        [bx + sideX, by + sideY],
      ];
      for (const [x, y] of [a, b, c, a, c, d])
        surface.add([x, 0.8, -y], [0, 1, 0], x, y, width, 0, MADE_OF.road);
      const [step, power] = ROAD_LAMPS[kind];
      for (let far = chanceOf(i + ax) * step; far < length; far += step)
        lamps.push(ax + (east * far) / length, 9, -(ay + (north * far) / length), power);
    }
  return lamps;
}

/**
 * All other buildings, over 200,000 of them: one box each, drawn from one
 * shape. Their real height is not recorded, so they stay low.
 */
function lowBuildings(rows, seen) {
  const place = [];
  const about = [];
  for (const row of rows) {
    const [x, y, width, depth, facing, area] = row.split(";").map(Number);
    if (!area || !seen(x, y, 60)) continue;
    const chance = chanceOf(x * 0.13 + y * 0.71);
    const height = area < 700 ? 6.5 + chance * 4 : area < 3000 ? 9 + chance * 9 : 10 + chance * 6;
    place.push(x, -y, width, depth);
    about.push(facing, height, chance);
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", box.attributes.position);
  geometry.setAttribute("normal", box.attributes.normal);
  geometry.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.setAttribute("about", new THREE.InstancedBufferAttribute(new Float32Array(about), 3));
  geometry.instanceCount = about.length / 3;
  return geometry;
}

const lines = async (file) => (await (await fetch(file)).text()).split("\n").filter(Boolean);

/** Everything of the city that this picture can see. */
export async function buildCity(shot, eye, seen) {
  const [tall, low, areas, roads] = await Promise.all([
    lines("/data/tall.csv"),
    lines("/data/low.csv"),
    lines("/data/areas.csv"),
    fetch("/data/roads.json").then((answer) => answer.json()),
  ]);

  const buildings = new Surface();
  addBuildings(buildings, tall, seen, shot.without ?? []);
  if (shot.wheel) addWheel(buildings, shot.wheel);
  if (shot.tower) addTurningTower(buildings, shot.tower);

  const ground = new Surface();
  const water = new Surface();
  for (const row of areas) {
    const [kind, coordinates] = row.split(";");
    for (const polygon of JSON.parse(coordinates)) {
      const rings = openRings(polygon);
      if (!rings.length) continue;
      if (kind !== "park") lay(water, rings, 0.5, 0, 0, MADE_OF.water);
      else if (!shot.noParks) lay(ground, rings, 0.3, 0, 0, MADE_OF.park);
    }
  }
  const lamps = addRoads(ground, roads, seen);

  const land = new Surface();
  for (const [x, z] of [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [1, -1],
  ]) {
    const [far, near] = [eye.x + x * 60_000, eye.z + z * 60_000];
    land.add([far, 0, near], [0, 1, 0], far, near, 0, 0, MADE_OF.land);
  }

  return {
    buildings: buildings.geometry(),
    low: lowBuildings(low, seen),
    ground: ground.geometry(),
    land: land.geometry(),
    water: water.geometry(),
    lamps,
  };
}
