import * as THREE from "three";

import { PAD_METRES, offsetRing, plateGeometry, type Point } from "@/shared/three/geometry";
import type { ModelPalette } from "@/shared/three/palette";

import { landmarkLabel } from "./label";
import type { Storeys } from "./storeys";

/** The pale rim around the outline, metres. */
const RIM_METRES = 1.4;
/** The disc that marks a building whose outline is not recorded, metres. */
const SPOT_RADIUS = 6;
/** How high its name hangs, and its size beside a landmark's name. */
const NAME_METRES = 9;
const NAME_SCALE = 0.45;

const spot = (): Point[] =>
  Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2;
    return [Math.cos(angle) * SPOT_RADIUS, Math.sin(angle) * SPOT_RADIUS];
  });

/** A building without a recorded height: its ground outline in sand, with its name above. */
export class FlatBuilding {
  readonly object = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];

  constructor(name: string, { pads }: Storeys, palette: ModelPalette) {
    const sand = new THREE.MeshStandardMaterial({ color: palette.highlight, roughness: 0.9 });
    const rim = new THREE.MeshStandardMaterial({ color: palette.plate, roughness: 0.9 });
    const label = landmarkLabel({ name, at: [0, 0], heightMetres: NAME_METRES }, NAME_METRES, palette);
    label.sprite.scale.multiplyScalar(NAME_SCALE);
    this.disposables.push(sand, rim, label);
    for (const ring of pads.length > 0 ? pads : [spot()]) {
      this.add(plateGeometry(offsetRing(ring, RIM_METRES), PAD_METRES), rim, PAD_METRES);
      this.add(plateGeometry(ring, PAD_METRES), sand, PAD_METRES * 2);
    }
    this.object.add(label.sprite);
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material, top: number) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = top;
    mesh.receiveShadow = true;
    this.disposables.push(geometry);
    this.object.add(mesh);
  }
}
