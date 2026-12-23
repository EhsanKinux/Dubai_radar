import * as THREE from "three";

import { Sky, Water } from "./atmosphere";
import { addBuilding, tapGeometry } from "./buildings";
import type { MoodName } from "./choices";
import { addStructures, Ground, towerCables, waterGeometry } from "./ground";
import { Life } from "./life";
import { mixMoods, moodOf, type Mood } from "./moods";
import { Site, type Block } from "./site";
import { facadeMaterial, Solids } from "./solids";

/** Shadows are drawn this far around the middle of the island and Creek Beach. */
const SHADOW_REACH = 980;
const SHADOW_MIDDLE = new THREE.Vector3(190, 0, 150);
const MOOD_SECONDS = 1.6;

/** The whole district: built once, then only the light changes. */
export class DistrictModel {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog("#ffffff", 1, 2);
  readonly site = new Site();
  readonly triangles: number;
  private readonly night = { value: 0 };
  private readonly sky = new Sky(30_000);
  private readonly water: Water;
  private readonly ground: Ground;
  private readonly life: Life;
  private readonly facade: THREE.MeshStandardMaterial;
  private readonly city: THREE.Mesh;
  private readonly cables = towerCables();
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.HemisphereLight();
  private readonly tap: ReturnType<typeof tapGeometry>;
  private readonly tapMesh: THREE.Mesh;
  private readonly marker: THREE.Mesh;
  private readonly mood: Mood;
  private change: { from: Mood; to: Mood; time: number } | null = null;
  private reflections: THREE.WebGLRenderTarget | null = null;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    mood: MoodName,
    highlight: string,
  ) {
    const solids = new Solids();
    this.site.blocks.forEach((block, i) => addBuilding(solids, block, i));
    addStructures(solids, this.site);
    this.triangles = solids.triangles;
    this.facade = facadeMaterial({ night: this.night });
    this.city = new THREE.Mesh(solids.build(), this.facade);
    this.city.castShadow = this.city.receiveShadow = true;
    this.city.frustumCulled = false;

    const small = Math.min(window.screen.width, window.screen.height) < 700;
    this.water = new Water(waterGeometry(), small ? 640 : 1280);
    this.water.mesh.renderOrder = -10;
    this.ground = new Ground(this.night);
    this.life = new Life(this.site);

    this.tap = tapGeometry(this.site.blocks);
    this.tapMesh = new THREE.Mesh(this.tap.geometry, new THREE.MeshBasicMaterial());
    this.tapMesh.updateMatrixWorld();
    this.marker = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: highlight, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
    );
    this.marker.visible = false;
    this.marker.renderOrder = 5;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 1.1;
    const { camera } = this.sun.shadow;
    camera.left = camera.bottom = -SHADOW_REACH;
    camera.right = camera.top = SHADOW_REACH;
    camera.near = 10;
    camera.far = 4_200;
    this.sun.target.position.copy(SHADOW_MIDDLE);

    this.group.add(this.sky.mesh, this.ground.group, this.water.mesh, this.city, this.life.group, this.cables, this.marker, this.sun, this.sun.target, this.fill);
    scene.fog = this.fog;
    // Nothing in the city moves, so its shadows are drawn once per light.
    renderer.shadowMap.autoUpdate = false;
    this.mood = moodOf(mood);
    this.light();
    this.reflect();
  }

  /** Changes the light, slowly unless motion is unwelcome. */
  setMood(name: MoodName) {
    const to = moodOf(name);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mixMoods(this.mood, this.mood, to, 1);
      this.light();
      this.reflect();
      return;
    }
    const from = moodOf(name);
    mixMoods(from, this.mood, this.mood, 0);
    this.change = { from, to, time: 0 };
  }

  /** Moves light and water on; returns whether another frame is needed. */
  frame(seconds: number, flowing: boolean): boolean {
    if (flowing) this.water.flow(Math.min(seconds, 0.05));
    if (!this.change) return false;
    this.change.time = Math.min(1, this.change.time + Math.min(seconds, 0.12) / MOOD_SECONDS);
    mixMoods(this.mood, this.change.from, this.change.to, this.change.time);
    this.light();
    if (this.change.time >= 1) {
      this.change = null;
      this.reflect();
    }
    return true;
  }

  blockUnder(ray: THREE.Raycaster): Block | null {
    const [hit] = ray.intersectObject(this.tapMesh, false);
    return hit?.faceIndex == null ? null : this.tap.blockAt(hit.faceIndex);
  }

  /** Draws less, for devices that cannot keep up. */
  simplify() {
    this.water.stopMirroring();
  }

  /** Lights up one building. */
  mark(block: Block | null) {
    this.marker.geometry.dispose();
    this.marker.visible = block !== null;
    if (block) this.marker.geometry = tapGeometry([{ ...block, top: block.top + 1, ring: grow(block.ring) }]).geometry;
  }

  private light() {
    const { mood } = this;
    this.sky.set(mood);
    this.water.set(mood);
    this.ground.set(mood);
    this.night.value = mood.night;
    this.sun.position.copy(mood.sun).multiplyScalar(2_000).add(SHADOW_MIDDLE);
    this.sun.color.copy(mood.sunColor);
    this.sun.intensity = mood.sunPower;
    this.fill.color.copy(mood.skyLight);
    this.fill.groundColor.copy(mood.groundLight);
    this.fill.intensity = mood.fill;
    this.fog.color.copy(toned(mood.horizon, mood.exposure));
    this.fog.near = mood.hazeNear;
    this.fog.far = mood.hazeFar;
    this.scene.environmentIntensity = mood.reflections;
    this.renderer.toneMappingExposure = mood.exposure;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private reflect() {
    this.reflections?.dispose();
    this.reflections = this.sky.reflections(this.renderer);
    this.scene.environment = this.reflections.texture;
  }

  dispose() {
    this.scene.environment = null;
    this.scene.fog = null;
    this.renderer.shadowMap.autoUpdate = true;
    for (const mesh of [this.city, this.tapMesh, this.marker, this.cables]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.sun.dispose();
    for (const item of [this.sky, this.water, this.ground, this.life]) item.dispose();
    this.reflections?.dispose();
  }
}

/**
 * Haze is mixed in after tone mapping, the sky before it. This gives the haze
 * the colour the horizon ends up with (three's neutral tone mapping below its
 * highlights), so the two meet without a line.
 */
function toned(color: THREE.Color, exposure: number): THREE.Color {
  const out = color.clone().multiplyScalar(exposure);
  const low = Math.min(out.r, out.g, out.b);
  const offset = low < 0.08 ? low - 6.25 * low * low : 0.04;
  out.r -= offset;
  out.g -= offset;
  out.b -= offset;
  const peak = Math.max(out.r, out.g, out.b);
  const start = 0.76;
  if (peak < start) return out;
  const d = 1 - start;
  const newPeak = 1 - (d * d) / (peak + d - start);
  out.multiplyScalar(newPeak / peak);
  const g = 1 - 1 / (0.15 * (peak - newPeak) + 1);
  return out.lerp(new THREE.Color(newPeak, newPeak, newPeak), g);
}

function grow(ring: Block["ring"]): Block["ring"] {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const y = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return ring.map((p) => {
    const length = Math.hypot(p[0] - x, p[1] - y) || 1;
    return [p[0] + ((p[0] - x) / length) * 1.8, p[1] + ((p[1] - y) / length) * 1.8];
  });
}
