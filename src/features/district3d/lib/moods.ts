import * as THREE from "three";

import type { MoodName } from "./choices";

/**
 * The three lights of the founder's pictures: bright day, golden hour and
 * blue hour. Light for a picture, not a sun study.
 */
interface MoodSpec {
  /** Degrees clockwise from north, and above the horizon. */
  sun: [bearing: number, height: number];
  sunColor: string;
  sunPower: number;
  zenith: string;
  horizon: string;
  /** Around the sun. */
  glow: string;
  clouds: number;
  skyLight: string;
  groundLight: string;
  fill: number;
  reflections: number;
  deep: string;
  shallow: string;
  haze: [near: number, far: number];
  exposure: number;
  /** 0 by day, 1 when lamps and windows are on. */
  night: number;
}

const specs: Record<MoodName, MoodSpec> = {
  day: {
    sun: [226, 47],
    sunColor: "#fff1d8",
    sunPower: 3.3,
    zenith: "#2f7fd0",
    horizon: "#cfe3f1",
    glow: "#fff6e2",
    clouds: 0.75,
    skyLight: "#bcdcf7",
    groundLight: "#cdbd9f",
    fill: 1.15,
    reflections: 0.8,
    deep: "#0a5f8c",
    shallow: "#1fa0c0",
    haze: [900, 7200],
    exposure: 1,
    night: 0,
  },
  sunset: {
    sun: [262, 13],
    sunColor: "#ffc48c",
    sunPower: 3.5,
    zenith: "#7f97c9",
    horizon: "#f3cfc6",
    glow: "#ffcf9d",
    clouds: 0.9,
    skyLight: "#c3c6ee",
    groundLight: "#c9a792",
    fill: 1.25,
    reflections: 0.85,
    deep: "#264a72",
    shallow: "#4f7fa3",
    haze: [600, 5600],
    exposure: 1.02,
    night: 0.22,
  },
  night: {
    sun: [300, 34],
    sunColor: "#8fa8e6",
    sunPower: 0.75,
    zenith: "#081634",
    horizon: "#4c5a92",
    glow: "#8a7fb4",
    clouds: 0.25,
    skyLight: "#46609c",
    groundLight: "#4a3a48",
    fill: 0.72,
    reflections: 0.5,
    deep: "#06142d",
    shallow: "#0f2a52",
    haze: [900, 6400],
    exposure: 1.08,
    night: 1,
  },
};

const colorKeys = ["sunColor", "zenith", "horizon", "glow", "skyLight", "groundLight", "deep", "shallow"] as const;
const numberKeys = ["sunPower", "clouds", "fill", "reflections", "exposure", "night"] as const;

/** A light that can be mixed with another, for changing slowly between them. */
export type Mood = Record<(typeof colorKeys)[number], THREE.Color> &
  Record<(typeof numberKeys)[number], number> & { sun: THREE.Vector3; hazeNear: number; hazeFar: number };

export function moodOf(name: MoodName): Mood {
  const spec = specs[name];
  const [bearing, height] = spec.sun.map((degrees) => (degrees * Math.PI) / 180);
  const mood = {
    sun: new THREE.Vector3(Math.sin(bearing) * Math.cos(height), Math.sin(height), -Math.cos(bearing) * Math.cos(height)),
    hazeNear: spec.haze[0],
    hazeFar: spec.haze[1],
  } as Mood;
  for (const key of colorKeys) mood[key] = new THREE.Color(spec[key]);
  for (const key of numberKeys) mood[key] = spec[key];
  return mood;
}

/** `from` moved `t` (0 to 1) of the way to `to`, written into `into`. */
export function mixMoods(into: Mood, from: Mood, to: Mood, t: number) {
  for (const key of colorKeys) into[key].copy(from[key]).lerp(to[key], t);
  for (const key of numberKeys) into[key] = THREE.MathUtils.lerp(from[key], to[key], t);
  into.sun.copy(from.sun).lerp(to.sun, t).normalize();
  into.hazeNear = THREE.MathUtils.lerp(from.hazeNear, to.hazeNear, t);
  into.hazeFar = THREE.MathUtils.lerp(from.hazeFar, to.hazeFar, t);
}
