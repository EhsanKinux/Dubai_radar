/**
 * A living room behind a wall of glass, in the light of the evening outside.
 * The window stays see-through: in the app the view over the Palm lies behind
 * it. An illustration; no real home is meant.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { ask, breathe, createRenderer, Exposure, FILM, halton, NOISE, RAD, Shadow, tell } from "./page.js";
import { lights, rooms } from "./places.js";

const room = rooms[ask("shot")];
const light = lights[ask("light")];
const passes = Number(ask("passes"));
const [width, height] = room.size;
const { depth, half } = room;
const CEILING = 2.9;

/** What a surface is made of. The shader below knows these by the same names, in capitals. */
const MADE_OF = {
  plaster: 0,
  wood: 1,
  frame: 2,
  cloth: 3,
  curtain: 4,
  metal: 5,
  globe: 6,
  leaf: 7,
  stone: 8,
  rug: 9,
  oak: 10,
  glow: 11,
};

/* ---- The room and what stands in it: x to the right, y up, the window at z = -depth ---- */

const pieces = [];
function put(shape, madeOf, matrix) {
  const piece = shape.index ? shape.toNonIndexed() : shape;
  if (matrix) piece.applyMatrix4(matrix);
  piece.deleteAttribute("uv");
  const kinds = new Float32Array(piece.attributes.position.count).fill(MADE_OF[madeOf]);
  piece.setAttribute("kind", new THREE.BufferAttribute(kinds, 1));
  pieces.push(piece);
}
const at = (x, y, z, turn = 0, lean = 0, tilt = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, tilt, "YXZ")),
    new THREE.Vector3(1, 1, 1),
  );
/** A block from one corner to the opposite one. */
const block = (x0, y0, z0, x1, y1, z1, madeOf) =>
  put(
    new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
    madeOf,
    at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
  );
const soft = (w, h, d, radius) => new RoundedBoxGeometry(w, h, d, 6, radius);
const round = (top, bottom, h, sides = 40) => new THREE.CylinderGeometry(top, bottom, h, sides);

function addWalls() {
  const [out, back, front] = [half + 0.3, 3, -depth - 0.25];
  block(-out, -0.2, front, out, 0, back, "wood");
  block(-out, CEILING, front, out, CEILING + 0.3, back, "plaster");
  block(-out, 0, front, -half, CEILING, back, "plaster");
  block(half, 0, front, out, CEILING, back, "stone");
  block(-out, 0, back, out, CEILING, back + 0.2, "plaster");
  const [outer, inner] = [-depth - 0.07, -depth + 0.05];
  for (const x of room.bars) block(x - 0.024, 0, outer, x + 0.024, CEILING, inner, "frame");
  block(-half, 0, outer, half, 0.07, inner, "frame");
  block(-half, CEILING - 0.09, outer, half, CEILING, inner, "frame");
  // A line of light along the ceiling.
  block(-half, CEILING - 0.035, -depth + 0.42, half, CEILING - 0.02, -depth + 0.45, "glow");
}

/** One sheet in folds, from the ceiling to the floor. */
function addCurtain([from, to, folds]) {
  const sheet = new THREE.PlaneGeometry(1, 1, folds * 16, 24);
  const place = sheet.attributes.position;
  for (let i = 0; i < place.count; i++) {
    const [across, up] = [place.getX(i) + 0.5, place.getY(i) + 0.5];
    const fold = across * folds * Math.PI * 2;
    const deep = 0.045 + 0.02 * Math.sin(across * 23) + 0.02 * (1 - up);
    const sway = 0.02 * Math.sin(up * 3 + across * 9) * (1 - up);
    place.setXYZ(
      i,
      from + (to - from) * across + 0.012 * Math.sin(fold * 2 + 1) + sway,
      0.012 + up * (CEILING - 0.03),
      -depth + 0.25 + deep * Math.sin(fold) + 0.012 * Math.sin(fold * 2.3 + up * 2),
    );
  }
  sheet.computeVertexNormals();
  put(sheet, "curtain");
}

function addArmchair([x, z, turn]) {
  const chair = at(x, 0, z, turn);
  const add = (shape, madeOf, matrix) => put(shape, madeOf, chair.clone().multiply(matrix));
  add(soft(0.72, 0.19, 0.74, 0.07), "cloth", at(0, 0.36, 0));
  add(soft(0.72, 0.13, 0.7, 0.06), "cloth", at(0, 0.49, -0.02, 0, 0.05));
  add(soft(0.74, 0.62, 0.17, 0.08), "cloth", at(0, 0.7, 0.34, 0, 0.22));
  add(soft(0.46, 0.3, 0.12, 0.055), "rug", at(0.05, 0.68, 0.2, 0.12, 0.3));
  for (const side of [-1, 1]) {
    add(soft(0.13, 0.42, 0.8, 0.06), "cloth", at(side * 0.42, 0.47, 0.03));
    for (const end of [-1, 1])
      add(
        round(0.016, 0.011, 0.28, 10),
        "oak",
        at(side * 0.36, 0.14, end * 0.3, 0, end * 0.12, -side * 0.12),
      );
  }
}

/** With two books and a cup. */
function addTable([x, z]) {
  put(round(0.23, 0.23, 0.018, 48), "oak", at(x, 0.47, z));
  put(round(0.012, 0.012, 0.46, 12), "metal", at(x, 0.24, z));
  put(round(0.15, 0.15, 0.012), "metal", at(x, 0.024, z));
  put(soft(0.2, 0.022, 0.14, 0.004), "rug", at(x - 0.04, 0.49, z + 0.02, 0.4));
  put(soft(0.17, 0.02, 0.125, 0.004), "plaster", at(x - 0.035, 0.512, z + 0.02, 0.15));
  put(round(0.034, 0.026, 0.07, 28), "plaster", at(x + 0.11, 0.514, z - 0.05));
}

/** A paper globe on a thin stem. */
function addLamp([x, y, z, radius]) {
  put(new THREE.SphereGeometry(radius, 40, 28), "globe", at(x, y, z));
  put(round(0.009, 0.009, y - radius, 10), "metal", at(x, (y - radius) / 2, z));
  put(round(0.13, 0.13, 0.014), "metal", at(x, 0.026, z));
}

/** Long leaves that bend over, in a pot. */
function addPlant([x, z, size]) {
  put(round(0.17 * size, 0.13 * size, 0.34 * size, 36), "plaster", at(x, 0.17 * size, z));
  const chance = (i) => {
    const value = Math.sin(i * 91.7 + 4.1) * 43758.5;
    return value - Math.floor(value);
  };
  for (let i = 0; i < 17; i++) {
    const [cos, sin] = [Math.cos(i * 2.399), Math.sin(i * 2.399)];
    const long = (0.75 + chance(i) * 0.75) * size;
    const steep = 1.25 - i * 0.045;
    const stem = (0.28 + chance(i + 9) * 0.42) * size;
    const leaf = new THREE.PlaneGeometry(1, 1, 6, 18);
    const place = leaf.attributes.position;
    for (let k = 0; k < place.count; k++) {
      const [across, along] = [place.getX(k) * 2, place.getY(k) + 0.5];
      const bend = along * along * 1.15;
      const wide = 0.075 * size * Math.sin(Math.PI * Math.min(1, along * 0.96 + 0.04)) ** 0.7;
      const out = along * long * Math.cos(steep) + bend * 0.32 * long;
      const up =
        0.3 * size + stem * Math.min(1, along * 3) + along * long * Math.sin(steep) - bend * 0.42 * long;
      place.setXYZ(
        k,
        x + cos * out - sin * across * wide,
        up - Math.abs(across) * wide * 0.35,
        z + sin * out + cos * across * wide,
      );
    }
    leaf.computeVertexNormals();
    put(leaf, "leaf");
  }
}

addWalls();
room.curtains.forEach(addCurtain);
addArmchair(room.chair);
addTable(room.table);
addLamp(room.lamp);
if (room.plant) addPlant(room.plant);
const [rugX, rugZ, rugSize] = room.rug;
put(round(rugSize, rugSize, 0.014, 72), "rug", at(rugX, 0.007, rugZ));
const furniture = mergeGeometries(pieces);

/* ---- The light: the evening sky through the window, the sun, and the lamp ---- */

const colour = (hex) => new THREE.Color(hex);
const [sunSide, sunUp] = [(light.sun[0] - room.azimuth) * RAD, light.sun[1] * RAD];
const sun = new THREE.Vector3(
  Math.sin(sunSide) * Math.cos(sunUp),
  Math.sin(sunUp),
  -Math.cos(sunSide) * Math.cos(sunUp),
);
const [lampX, lampY, lampZ, lampSize] = room.lamp;
const uniforms = {
  uEye: { value: new THREE.Vector3(...room.eye) },
  uSun: { value: sun },
  uZenith: { value: colour(light.zenith) },
  uHorizon: { value: colour(light.horizon) },
  uAnti: { value: colour(light.anti) },
  uMidSun: { value: colour(light.mid) },
  uMidAway: { value: colour(light.midAway) },
  uRise: { value: light.rise },
  uLow: { value: light.low },
  uGlow: { value: colour(light.glow).multiplyScalar(light.glowPower) },
  uSunLight: { value: colour(light.sunLight).multiplyScalar(light.sunPower) },
  uDepth: { value: depth },
  uCeiling: { value: CEILING },
  uBars: { value: [...room.bars, 99, 99].slice(0, 3) },
  uLamp: { value: new THREE.Vector3(lampX, lampY, lampZ) },
  // These change with each pass.
  uLight: { value: new THREE.Vector3() },
  uSkyMap: { value: null },
  uSkyMat: { value: null },
  uSunMap: { value: null },
  uSunMat: { value: null },
  uChance: { value: 0 },
};

const VERTEX = /* glsl */ `
  attribute float kind;
  varying vec3 vP, vN;
  varying float vKind;
  void main() {
    vP = position;
    vN = normal;
    vKind = kind;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  }
`;
const ROOM = /* glsl */ `
  precision highp float;
  varying vec3 vP, vN;
  varying float vKind;
  uniform vec3 uEye, uSun, uLight, uZenith, uHorizon, uAnti, uMidSun, uMidAway, uGlow, uSunLight, uLamp;
  uniform float uRise, uLow, uDepth, uCeiling, uChance;
  uniform float uBars[3];
  uniform sampler2D uSkyMap, uSunMap;
  uniform mat4 uSkyMat, uSunMat;
  const float LAMP = .8;
  ${NOISE}
  ${Object.entries(MADE_OF)
    .map(([name, number]) => `#define ${name.toUpperCase()} ${number}`)
    .join("\n")}

  vec3 sky(vec3 d) {
    float h = max(d.y, 0.);
    float a = dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * .5 + .5;
    vec3 rim = mix(uAnti, uHorizon, smoothstep(0., 1., a));
    vec3 c = mix(rim, mix(uMidAway, uMidSun, smoothstep(.1, 1., a)), 1. - exp(-h * uLow));
    c = mix(c, uZenith, 1. - exp(-h * uRise));
    float s = max(dot(d, uSun), 0.);
    c += uGlow * (pow(s, 6.) * .10 + pow(s, 60.) * .16 + pow(s, 500.) * .5);
    // Below the horizon lies the city, darker the steeper one looks down.
    return d.y < 0. ? c * mix(.75, .3, smoothstep(0., .35, -d.y)) : c;
  }
  float reached(sampler2D map, mat4 matrix, vec3 p) {
    vec3 s = (matrix * vec4(p, 1.)).xyz * .5 + .5;
    if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 1.;
    return step(s.z - .0004, texture2D(map, s.xy).r);
  }
  // What a mirroring surface sees of the window; less than zero where there is none.
  vec3 through(vec3 p, vec3 r) {
    if (r.z > -.02) return vec3(-1.);
    vec3 q = p + r * (-uDepth - p.z) / r.z;
    if (q.y > uCeiling - .09 || q.y < .07) return vec3(-1.);
    for (int i = 0; i < 3; i++) if (abs(q.x - uBars[i]) < .03) return vec3(-1.);
    return sky(r);
  }

  void main() {
    int k = int(vKind + .5);
    vec3 n = normalize(vN), V = normalize(vP - uEye);
    if (k != CURTAIN && k != LEAF && dot(n, V) > 0.) n = -n;

    vec3 a, e = vec3(0.);
    float gloss = 0., rough = .02, alpha = 1.;
    if (k == PLASTER) {
      a = vec3(.62, .60, .57);
    } else if (k == WOOD) { // boards of different lengths, with their grain
      float board = floor(vP.x / .19);
      float along = vP.z + h1(vec2(board, 3.)) * 2.;
      float grain = vn(vec2(vP.x * 46., along * 2.3)) * .6 + vn(vec2(vP.x * 150., along * 6.)) * .4;
      a = mix(vec3(.16, .095, .055), vec3(.30, .185, .11),
        h1(vec2(board, floor(along / 1.9))) * .55 + grain * .45);
      float gap = min(fract(vP.x / .19), 1. - fract(vP.x / .19));
      a *= smoothstep(0., .018, gap) * .5 + .5;
      gloss = .75;
      rough = .045;
    } else if (k == FRAME) {
      a = vec3(.045, .042, .04);
      gloss = .25;
      rough = .08;
    } else if (k == CLOTH) {
      a = vec3(.42, .36, .29) * (.86 + .28 * vn(vP.xy * 240.));
    } else if (k == CURTAIN) {
      a = vec3(.80, .76, .70);
    } else if (k == METAL) {
      a = vec3(.05, .045, .04);
      gloss = .5;
      rough = .05;
    } else if (k == GLOBE) {
      a = vec3(.82, .78, .70);
    } else if (k == LEAF) {
      a = vec3(.045, .085, .04);
      gloss = .18;
      rough = .12;
    } else if (k == STONE) {
      float v = vn(vP.zy * vec2(1.3, 2.2)) * .6 + vn(vP.zy * vec2(6., 9.)) * .4;
      a = mix(vec3(.30, .27, .24), vec3(.44, .40, .35), v);
      float slab = min(fract(vP.z / .9), 1. - fract(vP.z / .9));
      a *= .7 + .3 * smoothstep(0., .006, slab);
      gloss = .12;
      rough = .1;
    } else if (k == RUG) {
      a = vec3(.36, .30, .23) * (.8 + .4 * vn(vP.xz * 120.));
    } else if (k == OAK) {
      a = vec3(.22, .13, .075);
      gloss = .3;
      rough = .05;
    } else {
      a = vec3(.6);
      e = vec3(1., .66, .36) * 1.3 * LAMP;
    }

    vec3 c = vec3(0.);
    float open = dot(n, uLight);
    if (k == CURTAIN) { // light comes through from behind
      float facing = .5 + .5 * abs(n.z);
      c = a * sky(uLight) * abs(open) * reached(uSkyMap, uSkyMat, vP + uLight * .05) * 1.5;
      c += a * uSunLight * abs(dot(n, uSun)) * .30 * (.4 + .6 * facing);
      c += a * sky(vec3(V.x, max(V.y, .05), V.z)) * .20 * facing;
      alpha = mix(.93, .62, abs(dot(n, V)));
    } else {
      vec3 p = vP + n * .012;
      if (open > 0.) c += a * sky(uLight) * open * reached(uSkyMap, uSkyMat, p) * 2.6;
      float s = dot(n, uSun);
      if (s > 0.) c += a * uSunLight * s * reached(uSunMap, uSunMat, p) * .9;
    }
    // Light that walls, floor and ceiling hand on to each other, less of it deep in the room.
    vec3 handed = mix(uHorizon, uMidSun, .5) * .12 * mix(.25, 1., smoothstep(2.5, -uDepth, vP.z));
    c += a * handed * (n.y < -.5 ? 1.35 : n.y > .5 ? .55 : .8) * (k == CURTAIN ? .5 : 1.);
    vec3 toLamp = uLamp - vP;
    float far = length(toLamp);
    if (k == GLOBE) e += vec3(1., .70, .40) * LAMP * (1.05 + .45 * abs(dot(n, V)));
    else {
      float facing = dot(n, toLamp / far);
      facing = k == CURTAIN ? abs(facing) : max(facing, 0.);
      c += a * vec3(1., .62, .30) * LAMP * .34 * facing / (.12 + far * far);
    }
    if (gloss > 0.) {
      vec3 shake = vec3(h1(gl_FragCoord.xy + uChance), h1(gl_FragCoord.yx + uChance * 1.7),
        h1(gl_FragCoord.xy * 1.3 - uChance)) - .5;
      vec3 m = normalize(n + rough * shake * 2.);
      vec3 seen = through(vP, reflect(V, m));
      float part = gloss * (.05 + .95 * pow(1. - max(dot(-V, m), 0.), 5.));
      c = seen.x >= 0. ? mix(c, seen, part) : mix(c, vec3(.05, .045, .04), part * .7);
    }
    gl_FragColor = vec4((c + e) * alpha, alpha);
  }
`;
/** Everything but the curtains throws a shadow. */
const SOLID = /* glsl */ `
  varying float vKind;
  void main() {
    if (int(vKind + .5) == ${MADE_OF.curtain}) discard;
  }
`;

const sceneWith = (more) => {
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, side: THREE.DoubleSide, ...more });
  const mesh = new THREE.Mesh(furniture, material);
  mesh.frustumCulled = false;
  return new THREE.Scene().add(mesh);
};
const scene = sceneWith({ uniforms, fragmentShader: ROOM });
const shapes = sceneWith({ fragmentShader: SOLID, colorWrite: false });

const renderer = createRenderer(width, height);
renderer.setClearColor(0, 0);
const picture = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType });
const exposure = new Exposure(renderer, width, height);
const shadowFor = () =>
  new Shadow(renderer, {
    size: 2048,
    reach: 5.2,
    near: 0.1,
    far: 30,
    distance: 14,
    middle: new THREE.Vector3(0, 1.4, -depth / 2),
  });
const [skyShadow, sunShadow] = [shadowFor(), shadowFor()];
uniforms.uSkyMap.value = skyShadow.target.depthTexture;
uniforms.uSkyMat.value = skyShadow.matrix;
uniforms.uSunMap.value = sunShadow.target.depthTexture;
uniforms.uSunMat.value = sunShadow.matrix;

const camera = new THREE.PerspectiveCamera(room.fov, width / height, 0.05, 60);
camera.position.set(...room.eye);
camera.rotation.set(-room.down * RAD, 0, 0);

// Where the app lays the glow when the lamp comes on (`--lamp-x` and `--lamp-y` in `flight.css`).
camera.updateMatrixWorld();
const lamp = new THREE.Vector3(lampX, lampY, lampZ).project(camera);
const lampEdge = new THREE.Vector3(lampX + lampSize, lampY, lampZ).project(camera);
const percent = (value) => `${(value * 50).toFixed(1)}%`;
await tell(
  `lamp: x ${percent(lamp.x + 1)}, y ${percent(1 - lamp.y)}, radius ${percent(lampEdge.x - lamp.x)}`,
);

for (let i = 0; i < passes; i++) {
  const [a, b, c, d, e] = [2, 3, 5, 7, 11].map((prime) => halton(i + 1, prime));
  // One part of what can be seen through the window; and the sun, a little wide.
  const [side, up] = [(a - 0.5) * 156 * RAD, (b * 86 - 24) * RAD];
  uniforms.uLight.value.set(Math.sin(side) * Math.cos(up), Math.sin(up), -Math.cos(side) * Math.cos(up));
  skyShadow.cast(shapes, uniforms.uLight.value);
  sunShadow.cast(shapes, new THREE.Vector3((c - 0.5) * 0.02, (d - 0.5) * 0.02, 0).add(sun).normalize());
  uniforms.uChance.value = e * 100;
  camera.setViewOffset(width, height, c - 0.5, d - 0.5, width, height);
  renderer.setRenderTarget(picture);
  renderer.clear();
  renderer.render(scene, camera);
  exposure.add(picture.texture);
  if (i % 16 === 15) await breathe(renderer);
}

await exposure.develop(
  /* glsl */ `
    precision highp float;
    varying vec2 v;
    uniform sampler2D light;
    ${FILM}
    void main() {
      vec4 c = texture2D(light, v);
      gl_FragColor = vec4(film(c.a > .002 ? c.rgb / c.a * 1.25 : vec3(0.)), c.a);
    }
  `,
  {},
);
