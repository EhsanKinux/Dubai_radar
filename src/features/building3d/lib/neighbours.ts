import * as THREE from "three";

import type { ModelShape } from "@/shared/api/generated/model";
import { surroundingsGeometry } from "@/shared/three/geometry";
import type { ModelPalette } from "@/shared/three/palette";

import type { Storeys } from "./storeys";

interface Cutaway {
  eye: { value: THREE.Vector3 };
  reach: { value: number };
  strength: { value: number };
}

/** What is left standing of a building cut away, at least. */
const STUB_METRES = 3;

/**
 * A section cut: a building that stands between the camera and the one shown
 * is cut off below the line of sight to its foot. Whole buildings are cut, on
 * a level, so what is left still reads as a building.
 */
const CUT_VERTEX = /* glsl */ `
  if (cutStrength > 0.0) {
    float span = max(length(cutEye.xz), 1.0);
    vec2 ahead = -cutEye.xz / span;
    vec2 away = plan.xy - cutEye.xz;
    float along = dot(away, ahead);
    float aside = abs(ahead.x * away.y - ahead.y * away.x) - plan.z;
    float part = clamp((along + plan.z) / span, 0.0, 1.0);
    float level = max(${STUB_METRES.toFixed(1)}, cutEye.y * (1.0 - part) * 0.5);
    // 0 in the way, 1 clear of it: to the side, or level with the building and beyond.
    float room = cutReach * clamp(along / span, 0.15, 1.0);
    float clear = max(smoothstep(room, room * 1.35, aside), smoothstep(span - cutReach, span - cutReach * 0.4, along));
    transformed.y = mix(transformed.y, min(transformed.y, level), (1.0 - clear) * cutStrength);
  }`;

function applyCutaway(material: THREE.Material, cutaway: Cutaway, shade: boolean) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cutEye = cutaway.eye;
    shader.uniforms.cutReach = cutaway.reach;
    shader.uniforms.cutStrength = cutaway.strength;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 plan;\nvarying float vRise;\nuniform vec3 cutEye;\nuniform float cutReach;\nuniform float cutStrength;",
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${CUT_VERTEX}\nvRise = transformed.y;`);
    if (!shade) return;
    // Streets are in shade: walls darken a little towards the ground.
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRise;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 45.0, vRise));",
      );
  };
}

/** The buildings around: pale, and cut low where they would hide the one shown. */
export class Neighbours {
  readonly object = new THREE.Group();
  private readonly cutaway: Cutaway;
  private readonly disposables: { dispose(): void }[];

  constructor(shapes: ModelShape[], storeys: Storeys, palette: ModelPalette) {
    this.cutaway = {
      eye: { value: new THREE.Vector3(0, 0, 1) },
      reach: { value: storeys.radius * 1.1 + 4 },
      strength: { value: 1 },
    };
    const { solid, flat } = surroundingsGeometry(shapes);
    const pale = new THREE.MeshStandardMaterial({ color: palette.around, roughness: 0.9, envMapIntensity: 0.45 });
    const pad = new THREE.MeshStandardMaterial({ color: palette.flat, roughness: 1, envMapIntensity: 0.55 });
    applyCutaway(pale, this.cutaway, true);
    // The shadow is cut with the building.
    const shadow = new THREE.MeshDepthMaterial();
    applyCutaway(shadow, this.cutaway, false);
    const buildings = new THREE.Mesh(solid, pale);
    buildings.customDepthMaterial = shadow;
    buildings.castShadow = buildings.receiveShadow = true;
    const pads = new THREE.Mesh(flat, pad);
    pads.receiveShadow = true;
    this.object.add(buildings, pads);
    this.disposables = [solid, flat, pale, pad, shadow];
  }

  /** Follows the camera, and moves towards cut (1) or whole (0); false once there. */
  approach(goal: number, seconds: number, eye: THREE.Vector3): boolean {
    const { strength } = this.cutaway;
    this.cutaway.eye.value.copy(eye);
    if (strength.value === goal) return false;
    const step = Math.sign(goal - strength.value) * seconds * 1.6;
    strength.value = Math.min(1, Math.max(0, strength.value + step));
    return true;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }
}
