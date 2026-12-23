import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

import type { Mood } from "./moods";

/** The sky as a formula, shared by the dome, the water and the reflections. */
const skyFormula = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uGlow, uSun;
  uniform float uClouds, uNight;
  float skyHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float skyNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(skyHash(i), skyHash(i + vec2(1, 0)), f.x), mix(skyHash(i + vec2(0, 1)), skyHash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 skyColor(vec3 d) {
    float up = clamp(d.y, 0.0, 1.0);
    // Leaves the horizon gently, so sky and haze meet without a line.
    vec3 color = mix(uHorizon, uZenith, 1.0 - exp(-4.2 * up * up / (up + 0.07)));
    float near = max(dot(d, uSun), 0.0);
    float low = 1.0 - smoothstep(0.0, 0.35, up);
    color = mix(color, uGlow, 0.55 * pow(near, 5.0) * low + 0.35 * pow(near, 40.0));
    return color;
  }`;

function skyUniforms() {
  return {
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uClouds: { value: 0 },
    uNight: { value: 0 },
  };
}

function setSky(uniforms: ReturnType<typeof skyUniforms>, mood: Mood) {
  uniforms.uZenith.value.copy(mood.zenith);
  uniforms.uHorizon.value.copy(mood.horizon);
  uniforms.uGlow.value.copy(mood.glow);
  uniforms.uSun.value.copy(mood.sun);
  uniforms.uClouds.value = mood.clouds;
  uniforms.uNight.value = mood.night;
}

/** The sky dome with thin high cloud. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly uniforms = skyUniforms();
  private readonly material: THREE.ShaderMaterial;

  constructor(radius: number) {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${skyFormula}
        varying vec3 vDirection;
        void main() {
          vec3 d = normalize(vDirection);
          vec3 color = skyColor(d);
          if (d.y > 0.01) {
            // Wisps drawn out along the wind.
            vec2 p = d.xz / (d.y + 0.12) * vec2(1.1, 3.4);
            float cloud = skyNoise(p) * 0.5 + skyNoise(p * 2.3 + 7.0) * 0.28 + skyNoise(p * 5.1 + 3.0) * 0.16 + skyNoise(p * 11.0) * 0.08;
            cloud = smoothstep(0.52, 0.86, cloud) * uClouds * smoothstep(0.01, 0.16, d.y);
            color = mix(color, mix(uHorizon, uGlow, 0.5) * 1.06, cloud * 0.7);
          }
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -20;
  }

  set(mood: Mood) {
    setSky(this.uniforms, mood);
  }

  /** What windows reflect under this sky. Slow: once per light, not per frame. */
  reflections(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
    const generator = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    const mirror = new THREE.Mesh(this.mesh.geometry, this.material);
    scene.add(mirror);
    const target = generator.fromScene(scene, 0, 1, 40_000);
    generator.dispose();
    return target;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Open water: ripples over a mirror of the city and the sky. The mirror is a
 * second, smaller picture of the scene, drawn only when a frame is drawn.
 */
export class Water {
  readonly mesh: Reflector;
  private readonly uniforms: ReturnType<typeof waterUniforms>;

  constructor(geometry: THREE.BufferGeometry, mirrorPixels: number) {
    // The mirror wants its surface standing up; the mesh lays it down again.
    this.mesh = new Reflector(geometry.rotateX(Math.PI / 2), {
      textureWidth: mirrorPixels,
      textureHeight: Math.round(mirrorPixels * 0.62),
      clipBias: 0.02,
      multisample: 0,
      shader: { name: "CreekWater", uniforms: waterUniforms(), vertexShader: waterVertex, fragmentShader: waterFragment },
    });
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
    const material = this.mesh.material as THREE.ShaderMaterial;
    material.depthWrite = false;
    this.uniforms = material.uniforms as unknown as ReturnType<typeof waterUniforms>;
  }

  set(mood: Mood) {
    setSky(this.uniforms, mood);
    this.uniforms.uDeep.value.copy(mood.deep);
    this.uniforms.uShallow.value.copy(mood.shallow);
    this.uniforms.uSunColor.value.copy(mood.sunColor);
    this.uniforms.uHaze.value.set(mood.hazeNear, mood.hazeFar);
  }

  /** For slow devices: reflect the sky only, and save drawing the city twice. */
  stopMirroring() {
    this.mesh.onBeforeRender = () => {};
    this.uniforms.uMirror.value = 0;
  }

  /** Moves the ripples on. */
  flow(seconds: number) {
    this.uniforms.uTime.value = (this.uniforms.uTime.value + seconds) % 3600;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

function waterUniforms() {
  return {
    ...skyUniforms(),
    uDeep: { value: new THREE.Color() },
    uShallow: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uTime: { value: 0 },
    uMirror: { value: 1 },
    uHaze: { value: new THREE.Vector2(1, 2) },
    // Filled in by the mirror.
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  };
}

const waterVertex = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec3 vWorld;
  varying vec4 vMirror;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vMirror = textureMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const waterFragment = /* glsl */ `
  ${skyFormula}
  uniform vec3 uDeep, uShallow, uSunColor;
  uniform float uTime, uMirror;
  uniform vec2 uHaze;
  uniform sampler2D tDiffuse;
  varying vec3 vWorld;
  varying vec4 vMirror;
  float swell(vec2 p) {
    return skyNoise(p * 0.045 + uTime * 0.05) * 1.5
      + skyNoise(p * 0.13 - uTime * vec2(0.11, 0.07)) * 0.8
      + skyNoise(p * 0.37 + uTime * vec2(-0.16, 0.2)) * 0.42;
  }
  void main() {
    vec2 p = vWorld.xz;
    vec3 view = cameraPosition - vWorld;
    float distance = length(view);
    view /= distance;
    // Ripples smooth out with distance, so far water does not flicker.
    float calm = 1.0 / (1.0 + distance * 0.0022);
    float h = swell(p);
    vec2 slope = vec2(swell(p + vec2(0.9, 0.0)) - h, swell(p + vec2(0.0, 0.9)) - h);
    vec3 normal = normalize(vec3(-slope.x * 0.6 * calm, 1.0, -slope.y * 0.6 * calm));
    vec3 mirrored = reflect(-view, normal);
    mirrored.y = abs(mirrored.y);
    float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(view, normal), 0.0), 4.0);
    // Reflections are drawn out towards the viewer by the ripples.
    vec2 at = vMirror.xy / vMirror.w;
    vec2 shake = slope * vec2(0.012, 0.045);
    vec3 mirror = texture2D(tDiffuse, at + shake).rgb * 0.4
      + texture2D(tDiffuse, at + shake * 1.7 + vec2(0.0, 0.006)).rgb * 0.35
      + texture2D(tDiffuse, at - shake * 0.8 - vec2(0.0, 0.006)).rgb * 0.25;
    mirror = mix(skyColor(mirrored), mirror, uMirror);
    vec3 body = mix(uDeep, uShallow, 0.4 * skyNoise(p * 0.006) + 0.22 * h * calm);
    vec3 color = mix(body, mirror, clamp(fresnel * 0.9 + 0.16 + 0.14 * uNight, 0.0, 1.0));
    float glint = pow(max(dot(mirrored, uSun), 0.0), mix(60.0, 340.0, calm));
    color += uSunColor * glint * 1.1 * (1.0 - uNight * 0.7);
    color = mix(color, uHorizon, smoothstep(uHaze.x, uHaze.y, distance));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
