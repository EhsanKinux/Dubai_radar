import * as THREE from "three";

import { PAD_METRES, offsetRing, plateGeometry, roofGeometry, wallsGeometry } from "@/shared/three/geometry";
import type { ModelPalette } from "@/shared/three/palette";

import type { Slice, Storeys, Tier } from "./storeys";

/** Metres between the drawn window mullions: illustrative, no facade is recorded. */
const MULLION_METRES = 1.8;
const PLATE_METRES = 0.28;
/** Floor plates stand this far proud of the glass, which draws the floor lines. */
const PLATE_REACH = 0.1;

/** Glass between two mullions: see-through in the middle, solid at the edge. */
function mullionTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const glass = context.createLinearGradient(0, 64, 0, 0);
  glass.addColorStop(0, "rgba(255,255,255,0.9)");
  glass.addColorStop(1, "rgba(225,238,243,0.72)");
  context.fillStyle = glass;
  context.fillRect(0, 0, 64, 64);
  context.fillStyle = "rgba(150,168,176,1)";
  context.fillRect(0, 0, 3, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(1 / MULLION_METRES, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

interface Piece {
  tier: Tier;
  walls: THREE.InstancedMesh;
  plates: THREE.InstancedMesh;
  /** The chosen floor's band of light, one per tier that has that floor. */
  band: THREE.Mesh;
  roof?: THREE.Mesh;
}

/**
 * The building as glass storeys over real outlines. Each floor is its own
 * instance, so floors can be lit and lifted without rebuilding anything.
 */
export class GlassBuilding {
  readonly object = new THREE.Group();
  private readonly pieces: Piece[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  private readonly matrix = new THREE.Matrix4();

  constructor(
    private readonly storeys: Storeys,
    private readonly palette: ModelPalette,
  ) {
    const texture = mullionTexture();
    const glass = new THREE.MeshPhysicalMaterial({
      color: palette.glass,
      map: texture,
      transparent: true,
      metalness: 0.62,
      roughness: 0.1,
      envMapIntensity: 1.35,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
    const plate = new THREE.MeshStandardMaterial({ color: palette.plate, roughness: 0.7, metalness: 0 });
    const band = new THREE.MeshBasicMaterial({
      color: palette.highlight,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const roof = new THREE.MeshPhysicalMaterial({
      color: palette.glass,
      metalness: 0.35,
      roughness: 0.2,
      envMapIntensity: 1.2,
    });
    const pad = new THREE.MeshStandardMaterial({ color: palette.flat, roughness: 0.95 });
    this.disposables.push(texture, glass, plate, band, roof, pad);

    for (const tier of storeys.tiers) {
      const wallShape = this.keep(wallsGeometry(tier.ring));
      const plateShape = this.keep(plateGeometry(offsetRing(tier.ring, PLATE_REACH), PLATE_METRES));
      const bandShape = this.keep(wallsGeometry(offsetRing(tier.ring, PLATE_REACH + 0.1)));
      const walls = new THREE.InstancedMesh(wallShape, glass, tier.slices.length);
      // One plate under each floor, and one on top.
      const plates = new THREE.InstancedMesh(plateShape, plate, tier.slices.length + 1);
      const light = new THREE.Mesh(bandShape, band);
      walls.castShadow = plates.castShadow = plates.receiveShadow = true;
      // Lifted floors leave the first bounds; the building is always in view.
      walls.frustumCulled = plates.frustumCulled = light.frustumCulled = false;
      // Bands before glass, so the light shows through the storeys in front.
      light.renderOrder = 1;
      walls.renderOrder = 2;
      const piece: Piece = { tier, walls, plates, band: light };
      this.object.add(walls, plates, light);
      if (tier.roof) {
        const shape = this.keep(roofGeometry(offsetRing(tier.ring, PLATE_REACH), tier.roof.height, tier.roof.kind === "dome"));
        piece.roof = new THREE.Mesh(shape, roof);
        piece.roof.castShadow = true;
        piece.roof.frustumCulled = false;
        this.object.add(piece.roof);
      }
      this.pieces.push(piece);
    }
    for (const ring of storeys.pads) {
      const mesh = new THREE.Mesh(this.keep(plateGeometry(ring, PAD_METRES)), pad);
      mesh.position.y = PAD_METRES;
      this.object.add(mesh);
    }
  }

  private keep<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  /** How far the floors above the chosen one rise when it is opened. */
  get gap(): number {
    return Math.min(36, Math.max(this.storeys.metres * 3, this.storeys.height * 0.13));
  }

  /** Places every floor: `floor` is lit, and those above it are `lift` (0 to 1) of the way up. */
  update(floor: number, lift: number) {
    const rise = (slice: Slice) => (slice.floor > floor ? lift * this.gap : 0);
    for (const { tier, walls, plates, band, roof } of this.pieces) {
      const last = tier.slices.at(-1);
      tier.slices.forEach((slice, index) => {
        const up = rise(slice);
        this.matrix.makeScale(1, slice.top - slice.bottom, 1).setPosition(0, slice.bottom + up, 0);
        walls.setMatrixAt(index, this.matrix);
        this.matrix.makeTranslation(0, slice.bottom + up + PLATE_METRES / 2, 0);
        plates.setMatrixAt(index, this.matrix);
      });
      const top = last ? last.top + rise(last) : 0;
      this.matrix.makeTranslation(0, top + PLATE_METRES / 2, 0);
      plates.setMatrixAt(tier.slices.length, this.matrix);
      walls.instanceMatrix.needsUpdate = true;
      plates.instanceMatrix.needsUpdate = true;
      walls.computeBoundingSphere();
      if (roof) roof.position.y = top + PLATE_METRES / 2;

      const lit = tier.slices.filter((slice) => slice.floor === floor);
      band.visible = lit.length > 0;
      if (lit.length > 0) {
        band.position.y = lit[0].bottom;
        band.scale.y = Math.min(this.storeys.metres, lit.at(-1)!.top - lit[0].bottom);
      }
    }
  }

  /** The floor of a clicked wall, from the mesh and instance that were hit. */
  floorOf(object: THREE.Object3D, instance: number | undefined): number | null {
    const piece = this.pieces.find((p) => p.walls === object || p.plates === object);
    if (!piece || instance === undefined) return null;
    return piece.tier.slices[Math.min(instance, piece.tier.slices.length - 1)]?.floor ?? null;
  }

  dispose() {
    for (const { walls, plates } of this.pieces) {
      walls.dispose();
      plates.dispose();
    }
    for (const item of this.disposables) item.dispose();
  }
}
