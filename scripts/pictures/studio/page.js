/**
 * What the pages of the studio share: the order they are given, the light that
 * is added up pass by pass, and handing in the finished picture.
 */
import * as THREE from "three";

const order = new URLSearchParams(location.search);

/** What `list.mjs` says about this picture. */
export const ask = (name) => order.get(name);

export const RAD = Math.PI / 180;

/** A line in the terminal. */
export const tell = (...words) => fetch("/tell", { method: "POST", body: words.join(" ") });

const fail = (reason) => fetch("/failed", { method: "POST", body: String(reason?.stack ?? reason) });
addEventListener("error", (event) => fail(event.message));
addEventListener("unhandledrejection", (event) => fail(event.reason));

export function createRenderer(width, height) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setSize(width, height, false);
  renderer.autoClear = false;
  // Light is added up as it is. `film()` turns the sum into colours for a screen.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.getContext().getExtension("EXT_color_buffer_float");
  renderer.getContext().getExtension("EXT_float_blend");
  // Without this, whatever has a mistake in its shader would only be missing in the picture.
  renderer.debug.onShaderError = (gl, program, ...shaders) =>
    fail([gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))].join("\n"));
  return renderer;
}

/** Numbers from 0 to 1 that spread evenly however many are taken: one row for each prime. */
export function halton(index, prime) {
  let step = 1;
  let value = 0;
  for (let rest = index; rest > 0; rest = Math.floor(rest / prime)) {
    step /= prime;
    value += step * (rest % prime);
  }
  return value;
}

/** Lets the graphics card finish, so that the browser does not take the page for dead. */
export async function breathe(renderer) {
  renderer.getContext().finish();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** `h1` is chance, `vn` soft patches of it. Both are the same each time. */
export const NOISE = /* glsl */ `
  float h1(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** Any amount of light as a colour, the way film does it: bright parts keep their drawing. */
export const FILM = /* glsl */ `
  vec3 film(vec3 x) {
    x = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
    return pow(x, vec3(1. / 2.2));
  }
`;

/** What one direction of light reaches: a depth picture of the scene, seen from there. */
export class Shadow {
  constructor(renderer, { size, reach, near, far, distance, middle }) {
    this.renderer = renderer;
    this.camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, near, far);
    this.distance = distance;
    this.middle = middle;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.matrix = new THREE.Matrix4();
  }

  cast(scene, direction) {
    const { camera, renderer } = this;
    camera.position.copy(this.middle).addScaledVector(direction, this.distance);
    camera.up.set(0, 1, 0);
    if (Math.abs(direction.y) > 0.99) camera.up.set(1, 0, 0);
    camera.lookAt(this.middle);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }
}

const SHEET = /* glsl */ `
  varying vec2 v;
  void main() {
    v = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

/**
 * Adds the passes up. Each has the light from one other direction and the camera
 * moved by a part of a pixel; their average has soft shadows and smooth edges.
 */
export class Exposure {
  constructor(renderer, width, height) {
    const layer = (type) =>
      new THREE.WebGLRenderTarget(width, height, {
        type,
        depthBuffer: false,
        magFilter: THREE.LinearFilter,
        minFilter: THREE.LinearFilter,
      });
    Object.assign(this, { renderer, width, height, count: 0 });
    this.average = layer(THREE.FloatType);
    this.spare = layer(THREE.FloatType);
    this.finished = layer(THREE.UnsignedByteType);
    this.adding = this.sheet(
      /* glsl */ `
        precision highp float;
        varying vec2 v;
        uniform sampler2D before, pass;
        uniform float share;
        void main() {
          // One lamp seen head on must not outshine all other passes.
          gl_FragColor = mix(texture2D(before, v), min(texture2D(pass, v), vec4(24.)), share);
        }
      `,
      { before: { value: null }, pass: { value: null }, share: { value: 1 } },
    );
  }

  /** A flat sheet that fills the picture, to work on it as a whole. */
  sheet(fragmentShader, uniforms) {
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: SHEET,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene().add(mesh);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return {
      uniforms,
      draw: (target) => {
        this.renderer.setRenderTarget(target);
        this.renderer.render(scene, camera);
      },
    };
  }

  add(texture) {
    this.count += 1;
    const { uniforms } = this.adding;
    uniforms.before.value = this.average.texture;
    uniforms.pass.value = texture;
    uniforms.share.value = 1 / this.count;
    this.adding.draw(this.spare);
    [this.average, this.spare] = [this.spare, this.average];
  }

  /** Turns the average (`light`) into the picture, hands it in and goes on to the next order. */
  async develop(fragmentShader, uniforms) {
    const { width, height, renderer } = this;
    this.sheet(fragmentShader, { light: { value: this.average.texture }, ...uniforms }).draw(this.finished);
    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(this.finished, 0, 0, width, height, pixels);
    await handIn(width, height, pixels);
  }
}

/** Rows from the bottom up, as the graphics card gives them. */
export async function handIn(width, height, pixels) {
  const answer = await fetch(`/picture?width=${width}&height=${height}`, { method: "POST", body: pixels });
  const next = await answer.text();
  if (next) location.replace(next);
}
