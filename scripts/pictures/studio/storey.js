/**
 * One storey of the turning tower as a small glass model, with nothing around
 * it: slab, floor, core, glass and warm light. It slides out of the tower on the
 * last step of the introduction. A sketch; the real floor plan is not known.
 */
import * as THREE from "three";

import { turnedOutline } from "./city-shapes.js";
import { ask, breathe, createRenderer, Exposure, FILM, halton, RAD } from "./page.js";
import { turningTower } from "./places.js";

const passes = Number(ask("passes"));
const [width, height] = [640, 340];
/** The last storey that lights up on the tower, seen from the same side. */
const FLOOR = 58;
const BEARING = 230 * RAD;
const ABOVE = 27 * RAD;
const DISTANCE = 220;

/** What a surface is made of. The shader below knows these by the same names, in capitals. */
const MADE_OF = { slab: 0, floor: 1, core: 2, glass: 3 };

const outline = turnedOutline(turningTower, FLOOR).map(([x, y]) => [
  x - turningTower.middle[0],
  y - turningTower.middle[1],
]);
/** So many metres inside the edge. */
const inside = (metres) => outline.map((corner) => corner.map((value) => value * (1 - metres / 19.5)));

function shape(build) {
  const [position, normal, about] = [[], [], []];
  const face = (corners, facing, madeOf, long, from, to) => {
    const spots = [
      [0, from],
      [long, from],
      [long, to],
      [0, to],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[i]);
      normal.push(...facing);
      about.push(madeOf, ...spots[i]);
    }
  };
  build({
    walls(ring, from, to, madeOf) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const [east, north] = [b[0] - a[0], b[1] - a[1]];
        const long = Math.hypot(east, north);
        const out = Math.sign(north * (a[0] + b[0]) - east * (a[1] + b[1])) / long;
        const corner = ([x, y], up) => [x, up, -y];
        const corners = [corner(a, from), corner(b, from), corner(b, to), corner(a, to)];
        face(corners, [north * out, 0, east * out], madeOf, long, from, to);
      });
    },
    top(ring, up, madeOf) {
      face(
        ring.map(([x, y]) => [x, up, -y]),
        [0, 1, 0],
        madeOf,
        1,
        0,
        1,
      );
    },
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("about", new THREE.Float32BufferAttribute(about, 3));
  return geometry;
}
const solid = shape(({ walls, top }) => {
  walls(outline, -0.9, 0, MADE_OF.slab);
  top(outline, 0, MADE_OF.slab);
  top(inside(1.1), 0.05, MADE_OF.floor);
  walls(inside(13.2), 0, 3.3, MADE_OF.core);
  top(inside(13.2), 3.3, MADE_OF.core);
});
const glass = shape(({ walls }) => walls(inside(0.7), 0.05, 3.3, MADE_OF.glass));

const eye = new THREE.Vector3(
  Math.sin(BEARING) * Math.cos(ABOVE) * DISTANCE,
  Math.sin(ABOVE) * DISTANCE + 1.2,
  -Math.cos(BEARING) * Math.cos(ABOVE) * DISTANCE,
);
const camera = new THREE.PerspectiveCamera(8.7, width / height, 1, 600);
camera.position.copy(eye);
camera.lookAt(0, 1.2, 0);

const scene = new THREE.Scene();
for (const geometry of [solid, glass]) {
  const clear = geometry === glass;
  const material = new THREE.ShaderMaterial({
    uniforms: { uEye: { value: eye } },
    side: THREE.DoubleSide,
    transparent: clear,
    depthWrite: !clear,
    blending: clear ? THREE.CustomBlending : THREE.NoBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 about;
      varying vec3 vP, vN, vAbout;
      void main() {
        vP = position;
        vN = normal;
        vAbout = about;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vP, vN, vAbout;
      uniform vec3 uEye;
      const vec3 warm = vec3(1., .66, .34);
      ${Object.entries(MADE_OF)
        .map(([name, number]) => `#define ${name.toUpperCase()} ${number}`)
        .join("\n")}
      void main() {
        int k = int(vAbout.x + .5);
        vec3 n = normalize(vN), V = normalize(vP - uEye);
        // The blue of the evening, and the last light from the left.
        vec3 sky = mix(vec3(.05, .09, .18), vec3(.20, .32, .52), n.y * .5 + .5) * .8
          + max(dot(n, normalize(vec3(-.45, .8, .35))), 0.) * vec3(.35, .45, .62);
        vec3 c;
        float alpha = 1.;
        if (k == SLAB) {
          c = vec3(.80, .73, .62) * (sky + warm * .18) + (n.y > .5 ? warm * .5 : vec3(0.));
          if (n.y < .5) c += warm * .34 * smoothstep(-.9, -.1, vP.y);
        } else if (k == FLOOR) {
          float fromLamps = (length(vP.xz) - 9.) / 5.;
          c = vec3(.62, .44, .28) * (sky * .6 + warm * (1.15 + .9 * exp(-fromLamps * fromLamps)));
        } else if (k == CORE) {
          c = vec3(.85, .80, .72) * (sky * .8 + warm * (n.y > .5 ? .10 : .75 * (1. - vP.y / 4.4) + .18));
        } else {
          if (dot(n, V) > 0.) n = -n;
          float edge = pow(1. - abs(dot(n, V)), 3.);
          float bay = fract(vAbout.y / 3.33);
          float frame = step(bay, .045) + step(.955, bay) + step(3.12, vP.y) + step(vP.y, .22);
          frame = min(frame, 1.);
          vec3 pane = mix(vec3(.25, .42, .60), vec3(.75, .88, 1.), edge) * .5 + warm * .12;
          c = mix(pane, vec3(.92, .84, .70) * (sky + warm * .55), frame);
          alpha = mix(.20 + .35 * edge, 1., frame);
        }
        gl_FragColor = vec4(c * alpha, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
}

const renderer = createRenderer(width, height);
renderer.setClearColor(0, 0);
const picture = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType });
const exposure = new Exposure(renderer, width, height);
for (let i = 0; i < passes; i++) {
  camera.setViewOffset(width, height, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, width, height);
  renderer.setRenderTarget(picture);
  renderer.clear();
  renderer.render(scene, camera);
  exposure.add(picture.texture);
}
await breathe(renderer);
await exposure.develop(
  /* glsl */ `
    precision highp float;
    varying vec2 v;
    uniform sampler2D light;
    ${FILM}
    void main() {
      vec4 c = texture2D(light, v);
      gl_FragColor = vec4(film(c.a > .002 ? c.rgb / c.a * 1.05 : vec3(0.)), c.a);
    }
  `,
  {},
);
