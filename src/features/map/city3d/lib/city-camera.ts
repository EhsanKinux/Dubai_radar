import type { CesiumWidget } from "cesium";

import type { LngLat } from "@/lib/geo";

import { rangeToZoom, zoomToRange } from "../../lib/camera";
import type { MapCamera } from "../../types";
import type { Cesium } from "./cesium-loader";

/**
 * Moves the camera between the 2D map's terms (centre, zoom, bearing, pitch)
 * and Cesium's (target, heading, pitch, range), so switching views keeps the
 * same place in front of the visitor.
 */

/** Cesium looks straight down at -90°; a map pitch of 0 means the same. */
const MIN_TILT_DEGREES = 20;

function verticalFov(widget: CesiumWidget): number {
  const frustum = widget.camera.frustum as { fovy?: number };
  return frustum.fovy ?? Math.PI / 3;
}

export function applyMapCamera(Cesium: Cesium, widget: CesiumWidget, camera: MapCamera, duration = 0) {
  const { center, zoom, bearing } = camera;
  // A top-down 3D city is a flat map; always tilt a little to show height.
  const pitch = Math.max(camera.pitch, MIN_TILT_DEGREES);
  const range = zoomToRange(zoom, center[1], widget.canvas.clientHeight || 800, verticalFov(widget));
  const target = Cesium.Cartesian3.fromDegrees(center[0], center[1], 0);
  const offset = new Cesium.HeadingPitchRange(
    Cesium.Math.toRadians(bearing),
    Cesium.Math.toRadians(pitch - 90),
    range,
  );

  if (duration > 0) {
    widget.camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 1), { offset, duration });
  } else {
    widget.camera.lookAt(target, offset);
    // Release the lookAt lock so the visitor can move freely again.
    widget.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
  }
}

/** Flies to a building, close and tilted, keeping the current heading. */
export function flyToLocation(
  Cesium: Cesium,
  widget: CesiumWidget,
  location: LngLat,
  heightMetres = 120,
  duration = 1.6,
) {
  const target = Cesium.Cartesian3.fromDegrees(location[0], location[1], heightMetres / 2);
  widget.camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, Math.max(60, heightMetres / 2)), {
    offset: new Cesium.HeadingPitchRange(
      widget.camera.heading,
      Cesium.Math.toRadians(-28),
      Math.max(450, heightMetres * 3.2),
    ),
    duration,
  });
}

/** The point at the middle of the screen, on the ground or a building. */
function centreTarget(Cesium: Cesium, widget: CesiumWidget) {
  const { scene, canvas, camera } = widget;
  const middle = new Cesium.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
  const ray = camera.getPickRay(middle);
  const onGlobe = ray ? scene.globe.pick(ray, scene) : undefined;
  return onGlobe ?? camera.pickEllipsoid(middle, scene.globe.ellipsoid);
}

/** The current 3D camera in map terms, or null when it looks at the sky. */
export function readMapCamera(Cesium: Cesium, widget: CesiumWidget): MapCamera | null {
  const target = centreTarget(Cesium, widget);
  if (!target) return null;

  const cartographic = Cesium.Cartographic.fromCartesian(target);
  const range = Cesium.Cartesian3.distance(widget.camera.positionWC, target);
  const latitude = Cesium.Math.toDegrees(cartographic.latitude);
  const zoom = rangeToZoom(range, latitude, widget.canvas.clientHeight || 800, verticalFov(widget));

  return {
    center: [Cesium.Math.toDegrees(cartographic.longitude), latitude],
    zoom,
    bearing: Cesium.Math.toDegrees(widget.camera.heading),
    pitch: Math.min(85, Math.max(0, 90 + Cesium.Math.toDegrees(widget.camera.pitch))),
  };
}

/** Ground or surface position under a screen point, as [lng, lat]. */
export function pickLocation(
  Cesium: Cesium,
  widget: CesiumWidget,
  screen: { x: number; y: number },
): LngLat | null {
  const { scene, camera } = widget;
  const position = new Cesium.Cartesian2(screen.x, screen.y);
  const onSurface = scene.pickPositionSupported ? scene.pickPosition(position) : undefined;
  const point = onSurface ?? camera.pickEllipsoid(position, scene.globe.ellipsoid);
  if (!point) return null;
  const cartographic = Cesium.Cartographic.fromCartesian(point);
  return [Cesium.Math.toDegrees(cartographic.longitude), Cesium.Math.toDegrees(cartographic.latitude)];
}
