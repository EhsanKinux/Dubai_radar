"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import { CameraPilot, type Insets, type Lookout } from "@/shared/three/camera-pilot";

/** Runs the camera (`CameraPilot`) from React: where to stand, what is covered, when to start over. */
export function CameraRig({
  height,
  radius,
  elevation,
  insets,
  lookout,
  resetKey,
  onHeading,
}: {
  height: number;
  radius: number;
  /** Degrees above the ground of the first view. */
  elevation?: number;
  insets: Insets;
  lookout: Lookout | null;
  /** Change it to return to the first view. */
  resetKey: number;
  /** Degrees clockwise from north the camera looks towards, on every frame. */
  onHeading: (degrees: number) => void;
}) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const pilot = useRef<CameraPilot | null>(null);
  const lastReset = useRef(resetKey);

  // Declared first: the effects below use the pilot this one makes.
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const made = new CameraPilot(camera, canvas, { height, radius, elevation }, () => invalidate());
    pilot.current = made;
    return () => {
      made.dispose();
      pilot.current = null;
    };
  }, [camera, canvas, elevation, height, invalidate, radius]);

  useEffect(() => {
    pilot.current?.fit(size.width, size.height, insets);
  }, [camera, canvas, elevation, height, insets, radius, size.height, size.width]);

  useEffect(() => {
    pilot.current?.go(lookout);
  }, [camera, canvas, elevation, height, lookout, radius]);

  useEffect(() => {
    if (lastReset.current === resetKey) return;
    lastReset.current = resetKey;
    pilot.current?.reset();
  }, [resetKey]);

  useFrame((_, delta) => {
    if (pilot.current) onHeading(pilot.current.frame(delta));
  });

  return null;
}
