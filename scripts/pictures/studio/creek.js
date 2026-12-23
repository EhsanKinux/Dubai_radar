/** The app's own model of Dubai Creek Harbour (`src/features/district3d`), by day. */
import * as THREE from "three";

import { DistrictModel } from "../../../src/features/district3d/lib/model.ts";
import { handIn } from "./page.js";

/** Twice the size that is needed: made smaller, its edges are smooth. */
const [width, height] = [1720, 1440];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(width, height, false);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const camera = new THREE.PerspectiveCamera(38, width / height, 8, 40_000);
camera.position.set(-560, 400, -1010);
camera.lookAt(30, 40, -90);
camera.updateMatrixWorld();

const scene = new THREE.Scene();
const model = new DistrictModel(renderer, scene, "day", "#ebcb8b");
scene.add(model.group);

// Its light, reflections and water take a few moments to settle.
for (let i = 0; i < 24; i++) {
  model.frame(0.05, true);
  renderer.render(scene, camera);
  await new Promise((resolve) => setTimeout(resolve, 40));
}
renderer.render(scene, camera);
const gl = renderer.getContext();
const pixels = new Uint8Array(width * height * 4);
gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
await handIn(width, height, pixels);
