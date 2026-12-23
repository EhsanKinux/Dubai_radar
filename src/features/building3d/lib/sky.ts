import * as THREE from "three";

import type { ModelPalette } from "@/shared/three/palette";

/** Where the drawn sun stands: south-west, half way up. Light, not a sun study. */
export const SUN = new THREE.Vector3(-0.55, 0.72, 0.62).normalize();

/** A clear Gulf sky: haze at the horizon, blue above, a glow around the sun. */
export function skyMesh(palette: ModelPalette, radius: number, sunPower: number): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      haze: { value: new THREE.Color(palette.haze) },
      sky: { value: new THREE.Color(palette.sky) },
      ground: { value: new THREE.Color(palette.ground) },
      sunColor: { value: new THREE.Color(palette.sun) },
      sun: { value: SUN },
      power: { value: sunPower },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 haze, sky, ground, sunColor, sun;
      uniform float power;
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        vec3 color = mix(haze, sky, pow(clamp(d.y, 0.0, 1.0), 0.55));
        // Below the horizon only reflections see it; the scene has its own ground.
        color = mix(color, ground, power > 0.0 ? smoothstep(0.0, -0.12, d.y) : 0.0);
        float near = max(dot(d, sun), 0.0);
        color += sunColor * (0.18 * pow(near, 24.0) + power * pow(near, 900.0));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * What the glass reflects: the same sky, with a sun bright enough to glint.
 * Returns how to take it down again.
 */
export function installEnvironment(renderer: THREE.WebGLRenderer, target: THREE.Scene, palette: ModelPalette): () => void {
  const generator = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const sky = skyMesh(palette, 50, 40);
  scene.add(sky);
  const environment = generator.fromScene(scene, 0, 0.1, 100);
  generator.dispose();
  sky.geometry.dispose();
  (sky.material as THREE.Material).dispose();
  target.environment = environment.texture;
  return () => {
    target.environment = null;
    environment.dispose();
  };
}

/** The sun's shadows, over everything within `reach` metres. */
export function fitShadows(light: THREE.DirectionalLight, reach: number) {
  const { camera } = light.shadow;
  camera.left = camera.bottom = -reach;
  camera.right = camera.top = reach;
  camera.near = 1;
  camera.far = reach * 5;
  camera.updateProjectionMatrix();
}
