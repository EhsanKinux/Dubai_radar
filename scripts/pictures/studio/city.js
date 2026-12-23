/**
 * Dubai as an architect's model: every building, main road, park and stretch of
 * water that the app knows, from one place and in one light of `places.js`.
 */
import * as THREE from "three";

import { createScenes, lightOf } from "./city-light.js";
import { buildCity, turnedOutline } from "./city-shapes.js";
import { ask, breathe, createRenderer, Exposure, FILM, halton, RAD, Shadow, tell } from "./page.js";
import { lights, shots } from "./places.js";

const shot = shots[ask("shot")];
const light = lights[ask("light")];
const passes = Number(ask("passes"));
const [width, height] = shot.size;

const point = ([east, north, up]) => new THREE.Vector3(east, up, -north);
const eye = point(shot.eye);
const aim = point(shot.at);
const ahead = aim.clone().sub(eye);
const camera = new THREE.PerspectiveCamera(shot.fov, width / height, 8, 90_000);
camera.position.copy(eye);
camera.lookAt(aim);
camera.updateMatrixWorld();
const [right, up] = [0, 1].map((axis) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, axis));

const onGround = ahead.clone().setY(0).normalize();
const widest = Math.cos(((shot.fov * Math.max(1, width / height)) / 2 + 14) * RAD);
/** Worth drawing: ahead of the camera, or near enough to throw a shadow into the picture. */
function seen(east, north, size) {
  const [x, z] = [east - eye.x, -north - eye.z];
  const far = Math.hypot(x, z);
  if (far > (shot.far ?? 26_000) + size) return false;
  return far < 900 + size || (x * onGround.x + z * onGround.z) / far > widest;
}

/** Of something one metre away. */
const pixelsPerMetre = height / (2 * Math.tan((shot.fov / 2) * RAD));
const uniforms = lightOf(light, eye, width, height);
const inverse = new THREE.Matrix4();
const scenes = createScenes(await buildCity(shot, eye, seen), uniforms, inverse, pixelsPerMetre);

const renderer = createRenderer(width, height);
renderer.setClearColor(0, 0);
const target = () =>
  new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
  });
const [picture, mirror] = [target(), target()];
const exposure = new Exposure(renderer, width, height);

const shadowFor = () =>
  new Shadow(renderer, {
    size: 4096,
    reach: shot.reach,
    near: 1,
    far: shot.reach * 4,
    distance: shot.reach * 2,
    middle: point([...shot.middle, 0]),
  });
const [sunShadow, skyShadow] = [shadowFor(), shadowFor()];
uniforms.uSunMap.value = sunShadow.target.depthTexture;
uniforms.uSunMat.value = sunShadow.matrix;
uniforms.uSkyMap.value = skyShadow.target.depthTexture;
uniforms.uSkyMat.value = skyShadow.matrix;

/** Moves the camera by a part of a pixel, and over the lens where it is open. */
function aimCamera(shiftX, shiftY, onLens, angle) {
  let [x, y] = [shiftX - 0.5, shiftY - 0.5];
  camera.position.copy(eye);
  if (shot.lens) {
    const far = Math.sqrt(onLens) * shot.lens;
    const [aside, above] = [Math.cos(angle * Math.PI * 2) * far, Math.sin(angle * Math.PI * 2) * far];
    camera.position.addScaledVector(right, aside).addScaledVector(up, above);
    // What lies at the distance of `focus` stays where it is.
    const sharp = pixelsPerMetre / point(shot.focus).sub(eye).dot(ahead.clone().normalize());
    x -= aside * sharp;
    y += above * sharp;
  }
  camera.setViewOffset(width, height, x, y, width, height);
  camera.updateMatrixWorld();
  inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
}

function drawPass(i) {
  const [a, b, c, d, e, f] = [2, 3, 5, 7, 11, 13].map((prime) => halton(i + 1, prime));

  // One part of the sky, each as likely as any other; and the sun, a little wide.
  const flat = Math.sqrt(1 - a * a);
  uniforms.uLight.value
    .set(Math.cos(b * Math.PI * 2) * flat, Math.max(a, 0.04), Math.sin(b * Math.PI * 2) * flat)
    .normalize();
  skyShadow.cast(scenes.shapes, uniforms.uLight.value);
  if (light.sunPower > 0) {
    const wide = new THREE.Vector3((c - 0.5) * 0.036, (d - 0.5) * 0.018, (e - 0.5) * 0.036);
    sunShadow.cast(scenes.shapes, wide.add(uniforms.uSun.value).normalize());
  }

  aimCamera(c, d, e, f);
  uniforms.uPhase.value = i * 1.618;

  // First the city upside down, for the water to mirror.
  uniforms.uFlip.value = 1;
  uniforms.uMirror.value = null;
  renderer.setRenderTarget(mirror);
  renderer.clear();
  renderer.render(scenes.city, camera);
  if (light.lamps > 0) renderer.render(scenes.lamps, camera);

  uniforms.uFlip.value = 0;
  uniforms.uMirror.value = mirror.texture;
  renderer.setRenderTarget(picture);
  renderer.clear();
  renderer.render(scenes.sky, camera);
  renderer.render(scenes.city, camera);
  renderer.render(scenes.water, camera);
  if (light.lamps > 0) renderer.render(scenes.lamps, camera);
  exposure.add(picture.texture);
}

/**
 * The storeys that light up on the tower, as `towerBands` in
 * `src/features/onboarding/data/tower-bands.ts` has them: the outline of the two
 * front walls in percent of the picture, almost two storeys high to be seen.
 */
async function tellStoreys(tower) {
  const storey = tower.height / tower.floors;
  const spot = (east, north, up) => {
    const { x, y } = point([east, north, up]).project(camera);
    return [(x + 1) * 50, (1 - y) * 50];
  };
  for (const floor of ask("storeys").split(",").map(Number)) {
    const outline = turnedOutline(tower, floor);
    const low = outline.map(([x, y]) => spot(x, y, floor * storey));
    const high = outline.map(([x, y], i) => {
      const above = spot(x, y, (floor + 1) * storey);
      return low[i].map((value, axis) => value + (above[axis] - value) * 1.9);
    });
    const fromLeft = [0, 1, 2, 3].sort((a, b) => low[a][0] - low[b][0]);
    const [left, , , last] = fromLeft;
    const front = fromLeft.slice(1, 3).sort((a, b) => low[b][1] - low[a][1])[0];
    const corners = [low[left], low[front], low[last], high[last], high[front], high[left]];
    await tell(
      `"${corners.map((corner) => corner.map((value) => Number(value.toFixed(2))).join()).join(" ")}",`,
    );
  }
}

if (ask("storeys")) await tellStoreys(shot.tower);
for (let i = 0; i < passes; i++) {
  drawPass(i);
  if (i % 8 === 7) await breathe(renderer);
}

await exposure.develop(
  /* glsl */ `
    precision highp float;
    varying vec2 v;
    uniform sampler2D light;
    uniform float exposure, bloom;
    uniform vec2 pixel;
    ${FILM}
    float noise(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      // Bright lamps glow over what is beside them.
      vec3 glow = vec3(0.);
      float all = 0.;
      for (int i = -6; i <= 6; i++) for (int j = -6; j <= 6; j++) {
        vec2 o = vec2(float(i), float(j));
        float k = exp(-dot(o, o) / 18.);
        vec3 q = clamp(texture2D(light, v + o * pixel * 3.2).rgb - .6, 0., 3.);
        glow += mix(vec3(dot(q, vec3(.3, .5, .2))), q, .6) * k;
        all += k;
      }
      vec3 x = film((texture2D(light, v).rgb + glow / all * bloom) * exposure);
      // A trace of noise, or the sky would show steps.
      gl_FragColor = vec4(x + (noise(gl_FragCoord.xy) - .5) / 255., 1.);
    }
  `,
  {
    exposure: { value: light.exposure },
    bloom: { value: light.bloom },
    pixel: { value: new THREE.Vector2(1 / width, 1 / height) },
  },
);
