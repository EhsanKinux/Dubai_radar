import * as THREE from "three";

import type { ModelLandmark } from "@/shared/api/generated/model";
import type { ModelPalette } from "@/shared/three/palette";

const SCALE = 2;

/** The highest a name may stand above the eye, so a tall landmark's stays on a phone screen, below the title. */
const MAX_RISE = Math.tan((3 * Math.PI) / 180);

/** A name on a dark pill above a landmark, always the same size on screen. */
export function landmarkLabel(landmark: ModelLandmark, eye: number, palette: ModelPalette) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  const family = getComputedStyle(document.body).fontFamily;
  const font = `600 ${15 * SCALE}px ${family}`;
  context.font = font;
  const width = Math.ceil(context.measureText(landmark.name).width) + 28 * SCALE;
  const height = 32 * SCALE;
  const stem = 22 * SCALE;
  canvas.width = width;
  canvas.height = height + stem;
  context.fillStyle = palette.halo;
  context.globalAlpha = 0.82;
  context.beginPath();
  context.roundRect(0, 0, width, height, height / 2);
  context.fill();
  context.fillRect(width / 2 - SCALE / 2, height, SCALE, stem);
  context.globalAlpha = 1;
  context.font = font;
  context.fillStyle = palette.plate;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(landmark.name, width / 2, height / 2 + SCALE);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    sizeAttenuation: false,
    depthTest: false,
    transparent: true,
    fog: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  const unit = 0.062 / height;
  sprite.scale.set(width * unit, canvas.height * unit, 1);
  sprite.center.set(0.5, 0);
  const height3d = Math.min(landmark.heightMetres + 6, eye + Math.hypot(...landmark.at) * MAX_RISE);
  sprite.position.set(landmark.at[0], height3d, -landmark.at[1]);
  sprite.renderOrder = 10;
  return {
    name: landmark.name,
    sprite,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
