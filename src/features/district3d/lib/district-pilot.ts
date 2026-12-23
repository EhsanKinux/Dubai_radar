import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";

import type { Insets } from "@/shared/three/camera-pilot";

import type { DragMode, Viewpoint } from "./choices";
import { NOT_MIRRORED } from "./life";

const DEGREE = Math.PI / 180;
const FOV = 38;
/** The viewpoints were chosen on a picture this wide for its height. */
const PICTURE = 1.33;
const FLIGHT_SECONDS = 1.9;
/** How far the middle of the picture may be moved: to the edges of what is modelled. */
const LIMIT = { west: -1650, east: 2200, south: -1800, north: 1350 };
const SPIN_SECONDS = 0.7;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const toScene = ([east, up, north]: Viewpoint["from"]) => new THREE.Vector3(east, up, -north);

/**
 * The camera over the district: move, turn, tilt and zoom freely, or fly between
 * viewpoints. Touching the model takes over from a flight at once.
 */
export class DistrictPilot {
  private readonly controls: MapControls;
  private flight: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; time: number; seconds: number } | null = null;
  /** Turning back to north, on the spot: the angle left to go, radians. */
  private spin: { from: number; time: number } | null = null;
  private readonly listeners = new AbortController();
  /** Shape of the part of the screen that is free, width by height. */
  private free = PICTURE;
  private readonly direction = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    canvas: HTMLCanvasElement,
    /** Asks for another frame. */
    private readonly redraw: () => void,
  ) {
    camera.layers.enable(NOT_MIRRORED);
    // Before the controls add their own listeners, so the same press moves the model.
    const { signal } = this.listeners;
    canvas.addEventListener("pointerdown", this.takeOver, { signal });
    canvas.addEventListener("wheel", this.takeOver, { signal, passive: true });
    this.controls = new MapControls(camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.09,
      rotateSpeed: 0.55,
      zoomSpeed: 1.1,
      minPolarAngle: 4 * DEGREE,
      maxPolarAngle: 86.5 * DEGREE,
      minDistance: 60,
      maxDistance: 3_400,
      screenSpacePanning: false,
      // Towards what is under the mouse, as on the map.
      zoomToCursor: true,
    });
    this.controls.addEventListener("change", this.moved);
  }

  /** What a drag with the left button or one finger does. */
  drag(mode: DragMode) {
    this.controls.mouseButtons.LEFT = mode === "turn" ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    this.controls.touches.ONE = mode === "turn" ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN;
  }

  /** Turns on the spot until north is up. */
  faceNorth() {
    this.takeOver();
    const from = this.controls.getAzimuthalAngle();
    if (reducedMotion()) this.turnTo(0);
    else this.spin = { from, time: 0 };
    this.redraw();
  }

  private readonly takeOver = () => {
    this.flight = null;
    this.spin = null;
    this.controls.enabled = true;
  };

  private turnTo(angle: number) {
    const { target } = this.controls;
    const away = this.camera.position.clone().sub(target);
    const across = Math.hypot(away.x, away.z);
    this.stand(new THREE.Vector3(Math.sin(angle) * across, away.y, Math.cos(angle) * across).add(target), target.clone());
  }

  private readonly moved = () => {
    const { target } = this.controls;
    const x = THREE.MathUtils.clamp(target.x, LIMIT.west, LIMIT.east);
    const z = THREE.MathUtils.clamp(target.z, -LIMIT.north, -LIMIT.south);
    if (x !== target.x || z !== target.z) {
      this.camera.position.x += x - target.x;
      this.camera.position.z += z - target.z;
      target.set(x, target.y, z);
    }
    this.redraw();
  };

  /** Keeps the middle of the picture in the free part of the screen. */
  fit(width: number, height: number, insets: Insets) {
    this.free = Math.max(0.3, (width - insets.end) / Math.max(1, height - insets.bottom));
    this.camera.aspect = width / height;
    // On a tall phone the same picture needs a wider lens.
    this.camera.fov = width < height ? Math.min(62, FOV + (height / width - 1) * 20) : FOV;
    this.camera.setViewOffset(width, height, insets.end / 2, insets.bottom / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.redraw();
  }

  go(view: Viewpoint, instantly = false) {
    this.spin = null;
    const to: [THREE.Vector3, THREE.Vector3] = [toScene(view.from), toScene(view.to)];
    // Where less fits across, stand further back.
    const back = Math.min(1.7, Math.max(1, (PICTURE / this.free) ** 0.8));
    to[0].sub(to[1]).multiplyScalar(back).add(to[1]);
    if (instantly || reducedMotion()) {
      this.flight = null;
      this.stand(...to);
    } else {
      const from: [THREE.Vector3, THREE.Vector3] = [this.camera.position.clone(), this.controls.target.clone()];
      this.flight = { from, to, time: 0, seconds: FLIGHT_SECONDS };
      this.controls.enabled = false;
    }
    this.redraw();
  }

  /** Moves on by one frame; returns where the camera looks, degrees clockwise from north. */
  frame(seconds: number): number {
    if (this.flight) {
      const { from, to } = this.flight;
      this.flight.time = Math.min(1, this.flight.time + Math.min(seconds, 0.12) / this.flight.seconds);
      const t = ease(this.flight.time);
      const position = from[0].clone().lerp(to[0], t);
      // Over the roofs, not through them.
      position.y += Math.sin(Math.PI * t) * from[0].distanceTo(to[0]) * 0.12;
      this.stand(position, from[1].clone().lerp(to[1], t));
      if (this.flight.time >= 1) {
        this.flight = null;
        this.controls.enabled = true;
      }
      this.redraw();
    } else if (this.spin) {
      this.spin.time = Math.min(1, this.spin.time + Math.min(seconds, 0.12) / SPIN_SECONDS);
      this.turnTo(this.spin.from * (1 - ease(this.spin.time)));
      if (this.spin.time >= 1) this.spin = null;
      this.redraw();
    } else {
      this.controls.update();
    }
    this.camera.getWorldDirection(this.direction);
    return (Math.atan2(this.direction.x, -this.direction.z) / DEGREE + 360) % 360;
  }

  private stand(position: THREE.Vector3, target: THREE.Vector3) {
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.camera.lookAt(target);
  }

  dispose() {
    this.listeners.abort();
    this.controls.removeEventListener("change", this.moved);
    this.controls.dispose();
  }
}
