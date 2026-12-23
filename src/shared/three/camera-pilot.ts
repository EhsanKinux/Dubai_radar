import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/** Standing at a window: where, and which way the wall faces. */
export interface Lookout {
  position: [number, number, number];
  bearing: number;
}

/** Screen edges covered by panels, in pixels; the building is centred in the rest. */
export interface Insets {
  end: number;
  bottom: number;
}

const DEGREE = Math.PI / 180;
const ORBIT_FOV = 32;
const WINDOW_FOV = 62;
const FLIGHT_SECONDS = 1.4;
/** The first view: from the south-south-west, on the sunlit side. */
const START_BEARING = 202 * DEGREE;
const START_ELEVATION = 15;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Pose {
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  fov: number;
}

/**
 * One camera with two ways of moving: orbiting the building, or turning the
 * head at a window. Changing between them is a short flight (a jump with
 * reduced motion).
 */
export class CameraPilot {
  private readonly orbit: OrbitControls;
  private readonly target: THREE.Vector3;
  private readonly listeners = new AbortController();
  private readonly direction = new THREE.Vector3();
  private flight: { from: Pose; to: Pose; time: number; land: () => void } | null = null;
  private head = { yaw: 0, pitch: 0 };
  private touch: { id: number; x: number; y: number } | null = null;
  /** Where the orbit was left, to come back to from a window. */
  private left: Pose | null = null;
  private atWindow = false;
  private started = false;
  private screen = { width: 1, height: 1 };
  private insets: Insets = { end: 0, bottom: 0 };

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    /** `elevation`: degrees above the ground of the first view. */
    private readonly building: { height: number; radius: number; elevation?: number },
    /** Asks for another frame. */
    private readonly redraw: () => void,
  ) {
    this.target = new THREE.Vector3(0, building.height * 0.46, 0);
    this.orbit = new OrbitControls(camera, canvas);
    Object.assign(this.orbit, {
      enabled: false,
      enableDamping: true,
      dampingFactor: 0.08,
      enablePan: false,
      rotateSpeed: 0.7,
      minPolarAngle: 6 * DEGREE,
      maxPolarAngle: 87 * DEGREE,
      minDistance: Math.max(12, building.radius * 1.3),
      maxDistance: Math.max(900, building.height * 5, building.radius * 12),
    });
    this.orbit.target.copy(this.target);
    this.orbit.addEventListener("change", redraw);

    const { signal } = this.listeners;
    canvas.addEventListener("pointerdown", (event) => this.press(event), { signal });
    canvas.addEventListener("pointermove", (event) => this.turn(event), { signal });
    for (const name of ["pointerup", "pointercancel"] as const) {
      canvas.addEventListener(name, (event) => this.release(event), { signal });
    }
    canvas.addEventListener("wheel", (event) => this.zoom(event), { signal, passive: false });
  }

  /** Keeps the building in the middle of the free part of the screen. */
  fit(width: number, height: number, insets: Insets) {
    this.screen = { width, height };
    this.insets = insets;
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, insets.end / 2, insets.bottom / 2, width, height);
    this.redraw();
  }

  /** To a window, or (with null) back to the orbit. */
  go(lookout: Lookout | null) {
    if (lookout) {
      if (this.orbit.enabled) this.left = this.pose();
      this.orbit.enabled = false;
      this.atWindow = true;
      this.started = true;
      this.head = { yaw: -lookout.bearing * DEGREE, pitch: -3 * DEGREE };
      this.fly(
        {
          position: new THREE.Vector3(...lookout.position),
          rotation: this.headRotation(),
          fov: WINDOW_FOV,
        },
        () => {},
      );
      return;
    }
    if (this.atWindow) {
      this.atWindow = false;
      this.fly(this.left ?? this.firstPose(), () => this.startOrbit());
    } else if (!this.started) {
      // The first view: a short descent towards the building.
      this.started = true;
      const first = this.firstPose();
      const from = first.position.clone().sub(this.target).multiplyScalar(1.5).add(this.target);
      from.y += this.building.height * 0.5;
      this.setPose({ position: from, rotation: this.facingTarget(from), fov: ORBIT_FOV });
      this.fly(first, () => this.startOrbit());
    }
  }

  /** Back to the first view. */
  reset() {
    if (this.atWindow) return;
    this.orbit.enabled = false;
    this.fly(this.firstPose(), () => this.startOrbit());
  }

  /** Moves on by one frame; returns where the camera looks, degrees clockwise from north. */
  frame(seconds: number): number {
    if (this.flight) {
      const { from, to, land } = this.flight;
      // A slow frame (the first one) must not skip the flight.
      this.flight.time = Math.min(1, this.flight.time + Math.min(seconds, 0.05) / FLIGHT_SECONDS);
      const t = ease(this.flight.time);
      this.setPose({
        position: from.position.clone().lerp(to.position, t),
        rotation: from.rotation.clone().slerp(to.rotation, t),
        fov: THREE.MathUtils.lerp(from.fov, to.fov, t),
      });
      if (this.flight.time >= 1) {
        this.flight = null;
        land();
      }
      this.redraw();
    } else if (this.orbit.enabled) {
      this.orbit.update();
    }
    this.camera.getWorldDirection(this.direction);
    return (Math.atan2(this.direction.x, -this.direction.z) / DEGREE + 360) % 360;
  }

  dispose() {
    this.listeners.abort();
    this.orbit.removeEventListener("change", this.redraw);
    this.orbit.dispose();
  }

  private startOrbit() {
    this.orbit.target.copy(this.target);
    this.orbit.enabled = true;
    this.orbit.update();
  }

  private pose(): Pose {
    const { position, quaternion, fov } = this.camera;
    return { position: position.clone(), rotation: quaternion.clone(), fov };
  }

  private setPose({ position, rotation, fov }: Pose) {
    this.camera.position.copy(position);
    this.camera.quaternion.copy(rotation);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private fly(to: Pose, land: () => void) {
    if (reducedMotion()) {
      this.flight = null;
      this.setPose(to);
      land();
    } else {
      this.flight = { from: this.pose(), to, time: 0, land };
    }
    this.redraw();
  }

  private facingTarget(from: THREE.Vector3): THREE.Quaternion {
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, this.target, this.camera.up));
  }

  /** Far enough back that the whole building fits in the free part of the screen. */
  private firstPose(): Pose {
    const { height, radius } = this.building;
    const elevation = (this.building.elevation ?? START_ELEVATION) * DEGREE;
    const { width, height: tall } = this.screen;
    const half = Math.tan((ORBIT_FOV * DEGREE) / 2);
    const freeHeight = Math.max(160, tall - this.insets.bottom) / tall;
    const freeWidth = Math.max(160, width - this.insets.end) / width;
    const forHeight = (height * 0.5 + radius * 0.35) / (half * freeHeight);
    const forWidth = radius / (half * (width / tall) * freeWidth);
    const distance = Math.max(forHeight, forWidth, 30) * 1.32;
    const position = new THREE.Vector3(
      Math.sin(START_BEARING) * Math.cos(elevation),
      Math.sin(elevation),
      -Math.cos(START_BEARING) * Math.cos(elevation),
    )
      .multiplyScalar(distance)
      .add(this.target);
    return { position, rotation: this.facingTarget(position), fov: ORBIT_FOV };
  }

  private headRotation(): THREE.Quaternion {
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(this.head.pitch, this.head.yaw, 0, "YXZ"));
  }

  private press(event: PointerEvent) {
    if (!this.atWindow || this.touch) return;
    this.touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.canvas.setPointerCapture(event.pointerId);
  }

  private turn(event: PointerEvent) {
    if (!this.atWindow || this.flight || this.touch?.id !== event.pointerId) return;
    const scale = (this.camera.fov * DEGREE) / this.canvas.clientHeight;
    const pitch = this.head.pitch + (event.clientY - this.touch.y) * scale;
    this.head = {
      yaw: this.head.yaw + (event.clientX - this.touch.x) * scale,
      pitch: THREE.MathUtils.clamp(pitch, -65 * DEGREE, 35 * DEGREE),
    };
    this.touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.camera.quaternion.copy(this.headRotation());
    this.redraw();
  }

  private release(event: PointerEvent) {
    if (this.touch?.id === event.pointerId) this.touch = null;
  }

  private zoom(event: WheelEvent) {
    if (!this.atWindow) return;
    event.preventDefault();
    if (this.flight) return;
    this.camera.fov = THREE.MathUtils.clamp(this.camera.fov * Math.exp(event.deltaY * 0.001), 18, 75);
    this.camera.updateProjectionMatrix();
    this.redraw();
  }
}
