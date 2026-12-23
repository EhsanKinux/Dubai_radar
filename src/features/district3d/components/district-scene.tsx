"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import type { Insets } from "@/shared/three/camera-pilot";
import { readModelPalette } from "@/shared/three/palette";

import type { DragMode, MoodName, Viewpoint } from "../lib/choices";
import { DistrictPilot } from "../lib/district-pilot";
import { DistrictModel } from "../lib/model";
import type { Block } from "../lib/site";

/** The water keeps moving this long after the last touch, then rests to save power. */
const FLOW_SECONDS = 14;
/** This many slow frames in a row, each longer than this many seconds, and less is drawn. */
const SLOW = { frames: 14, seconds: 0.042 };
/** A press that moves further than this many pixels is a drag, not a tap. */
const TAP_REACH = 7;

export interface Flight {
  view: Viewpoint;
  /** Changes with every request, so the same viewpoint can be flown to again. */
  key: number;
}

export interface DistrictSceneProps {
  label: string;
  mood: MoodName;
  flight: Flight;
  drag: DragMode;
  /** Changes with every press of the compass. */
  northKey: number;
  insets: Insets;
  selected: Block | null;
  onSelect: (block: Block | null) => void;
  onHeading: (degrees: number) => void;
  /** Called once the city stands, with everything in it that can be tapped. */
  onReady: (blocks: Block[]) => void;
}

function District({ mood, flight, drag, northKey, insets, selected, onSelect, onHeading, onReady }: Omit<DistrictSceneProps, "label">) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const setDpr = useThree((state) => state.setDpr);
  const model = useRef<DistrictModel | null>(null);
  const pilot = useRef<DistrictPilot | null>(null);
  const touched = useRef(0);
  const flown = useRef(false);
  const slow = useRef({ frames: 0, steps: 0 });
  const first = useRef({ mood, onReady });
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  // Declared first: the effects below use what this one makes.
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const made = new DistrictModel(gl, scene, first.current.mood, readModelPalette().highlight);
    const flying = new DistrictPilot(camera, gl.domElement, () => invalidate());
    model.current = made;
    pilot.current = flying;
    flown.current = false;
    slow.current = { frames: 0, steps: 0 };
    scene.add(made.group);

    const canvas = gl.domElement;
    const listeners = new AbortController();
    const { signal } = listeners;
    const touch = () => {
      touched.current = performance.now();
      invalidate();
    };
    let press: { x: number; y: number } | null = null;
    canvas.addEventListener("wheel", touch, { signal, passive: true });
    canvas.addEventListener("pointermove", (event) => event.buttons > 0 && touch(), { signal });
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        press = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
        touch();
      },
      { signal },
    );
    canvas.addEventListener(
      "pointerup",
      (event) => {
        if (!press || !event.isPrimary || Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_REACH) return;
        const area = canvas.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(
          new THREE.Vector2(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2),
          camera,
        );
        select.current(made.blockUnder(ray));
      },
      { signal },
    );
    touch();
    first.current.onReady(made.site.blocks);
    return () => {
      listeners.abort();
      scene.remove(made.group);
      made.dispose();
      flying.dispose();
      model.current = null;
      pilot.current = null;
    };
  }, [camera, gl, invalidate, scene]);

  useEffect(() => {
    pilot.current?.fit(size.width, size.height, insets);
  }, [camera, gl, insets, scene, size.height, size.width]);

  useEffect(() => {
    pilot.current?.drag(drag);
  }, [camera, drag, gl, scene]);

  const turned = useRef(northKey);
  useEffect(() => {
    if (turned.current === northKey) return;
    turned.current = northKey;
    pilot.current?.faceNorth();
  }, [northKey]);

  useEffect(() => {
    // The first view is there at once; later ones are flown to.
    pilot.current?.go(flight.view, !flown.current);
    flown.current = true;
    touched.current = performance.now();
  }, [camera, flight, gl, scene]);

  useEffect(() => {
    model.current?.setMood(mood);
    touched.current = performance.now();
    invalidate();
  }, [gl, invalidate, mood, scene]);

  useEffect(() => {
    model.current?.mark(selected);
    invalidate();
  }, [gl, invalidate, scene, selected]);

  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, seconds) => {
    if (!model.current || !pilot.current) return;
    const flowing = !still && performance.now() - touched.current < FLOW_SECONDS * 1000;
    const changing = model.current.frame(seconds, flowing);
    onHeading(pilot.current.frame(seconds));
    if (changing || flowing) invalidate();

    // Longer gaps are a page in the background, not a slow device.
    const { current } = slow;
    current.frames = seconds > SLOW.seconds && seconds < 0.4 ? current.frames + 1 : 0;
    if (current.frames >= SLOW.frames && current.steps < 2) {
      current.frames = 0;
      current.steps += 1;
      if (current.steps === 1) setDpr(1);
      else model.current.simplify();
    }
  });

  return null;
}

/** The 3D scene of the district. Everything it says is also in the panel beside it. */
export function DistrictScene({ label, ...scene }: DistrictSceneProps) {
  return (
    <Canvas
      role="img"
      aria-label={label}
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 1.5]}
      camera={{ fov: 38, near: 8, far: 40_000 }}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, powerPreference: "high-performance" }}
      className="cursor-grab touch-none active:cursor-grabbing"
    >
      <District {...scene} />
    </Canvas>
  );
}
