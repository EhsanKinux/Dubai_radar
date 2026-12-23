/**
 * Where the camera stands for each picture, and the light it finds there.
 *
 * Places are metres east and north of a point near Emirates Hills (UTM zone 40
 * north, less 325,000 and 2,780,000); a third number is the height. Directions
 * are those of a compass: 0 is north, 90 east.
 */
import { RAD } from "./page.js";

/** Up in the air: so far from a place, in that direction, at that height. */
function beside([x, y], distance, bearing, height) {
  return [x + Math.sin(bearing * RAD) * distance, y + Math.cos(bearing * RAD) * distance, height];
}

/** A point to look at: straight ahead in that direction, and so many degrees down. */
function ahead([x, y, height], bearing, down) {
  return [
    x + Math.sin(bearing * RAD) * 1000,
    y + Math.cos(bearing * RAD) * 1000,
    height - Math.tan(down * RAD) * 1000,
  ];
}

/**
 * `sun`: direction and height in degrees, `disc` how bright it is itself.
 * The sky goes from `horizon` (`anti` on the side away from the sun) through
 * `mid` and `midAway` to `zenith`; `low` and `rise` say how soon.
 * `lit` is how many windows have light, `lamps` how bright the streets are.
 */
// prettier-ignore
export const lights = {
  dusk: {
    sun: [294, 3.6], low: 20, rise: 6,
    zenith: "#164a86", horizon: "#ffb777", mid: "#d9bfae", midAway: "#a9bdd2", anti: "#c9b7b8",
    glow: "#ffb066", glowPower: 0.7,
    cloud: 0.45, cloudLight: "#ffd3ad", cloudDark: "#5a6785",
    sunLight: "#ffa35c", sunPower: 3.3, skyPower: 0.62,
    lit: 0.2, lamps: 0.15, haze: 0.000022, sea: "#0a5064", exposure: 1.06, bloom: 0.3,
  },
  blueHour: {
    sun: [298, -4], low: 26, rise: 8,
    zenith: "#0a2550", horizon: "#e58a48", mid: "#6f8ea6", midAway: "#38618c", anti: "#7d7f92",
    glow: "#ff9a4d", glowPower: 0.22,
    cloud: 0.3, cloudLight: "#b98a78", cloudDark: "#1d3a5e",
    sunLight: "#000000", sunPower: 0, skyPower: 0.6,
    lit: 1.15, lamps: 1.1, haze: 0.000016, sea: "#05283c", exposure: 1.55, bloom: 0.45,
  },
  lowSun: {
    sun: [297, 1.9], low: 9, rise: 2.6,
    zenith: "#235a97", horizon: "#ff9440", mid: "#ffb878", midAway: "#d59d92", anti: "#e58d62",
    glow: "#ffa84c", glowPower: 0.9, disc: 12,
    cloud: 0.8, cloudLight: "#ffb67c", cloudDark: "#a07a94",
    sunLight: "#ff9850", sunPower: 2.8, skyPower: 0.5,
    lit: 0.4, lamps: 0.35, haze: 0.000026, sea: "#0c3d50", exposure: 0.98, bloom: 0.3,
  },
  afternoon: {
    sun: [280, 24], low: 8, rise: 3.4,
    zenith: "#2f78bf", horizon: "#e9e4d4", mid: "#cfe0e8", midAway: "#bcd6e6", anti: "#d5e2e8",
    glow: "#fff0d0", glowPower: 0.5,
    cloud: 0.6, cloudLight: "#ffffff", cloudDark: "#cfdce8",
    sunLight: "#ffe6bf", sunPower: 3, skyPower: 0.7,
    lit: 0, lamps: 0, haze: 0.000026, sea: "#0f7c93", exposure: 0.84, bloom: 0.1,
  },
  morning: {
    sun: [98, 13], low: 14, rise: 7,
    zenith: "#3f86c4", horizon: "#ffd2a0", mid: "#f3e2cf", midAway: "#f3dfca", anti: "#ffcfa2",
    glow: "#ffd9a0", glowPower: 0.4,
    cloud: 0.6, cloudLight: "#fff0dc", cloudDark: "#b9c9da",
    sunLight: "#ffc27c", sunPower: 3.5, skyPower: 0.62,
    lit: 0.02, lamps: 0, haze: 0.00004, sea: "#1d6680", exposure: 0.88, bloom: 0.1,
  },
  noon: {
    sun: [128, 42], low: 0.001, rise: 6,
    zenith: "#2872c2", horizon: "#d3e6f0", mid: "#d3e6f0", midAway: "#cfe3ee", anti: "#cfe3ee",
    glow: "#fff4de", glowPower: 0.3,
    cloud: 0.6, cloudLight: "#ffffff", cloudDark: "#d3dfea",
    sunLight: "#ffedd2", sunPower: 2.8, skyPower: 0.7,
    lit: 0, lamps: 0, haze: 0.00003, sea: "#0c6b88", exposure: 0.8, bloom: 0.05,
  },
  sunset: {
    sun: [266.25, 1.35], low: 16, rise: 6,
    zenith: "#3a6494", horizon: "#ff9c4e", mid: "#f2ab78", midAway: "#d99a8c", anti: "#e09a78",
    glow: "#ffae58", glowPower: 0.75, spread: 0.9, disc: 7,
    cloud: 0.7, cloudLight: "#ffc08c", cloudDark: "#94799a",
    sunLight: "#ff9c58", sunPower: 2.2, skyPower: 0.6,
    lit: 0.5, lamps: 0.4, haze: 0.00004, sea: "#13303f", exposure: 0.98, bloom: 0.25,
  },
  night: {
    sun: [268, -7], low: 24, rise: 9,
    zenith: "#061634", horizon: "#4a5a78", mid: "#1f3f68", midAway: "#1c3a63", anti: "#3c4f70",
    glow: "#d9824a", glowPower: 0.05,
    cloud: 0.2, cloudLight: "#3d5a80", cloudDark: "#10264a",
    sunLight: "#000000", sunPower: 0, skyPower: 0.55,
    lit: 1.3, lamps: 1.2, haze: 0.00002, sea: "#04182a", exposure: 1.6, bloom: 0.6,
  },
};

/** The middle of Cayan Tower, the hero of the introduction. */
const cayan = [-12059.6, -4151.8];
const burjKhalifa = [1132, 7899];

/**
 * Cayan Tower turns by a quarter on its way up. Our data has only its outline on
 * the ground, so its 73 storeys are laid on top of each other here.
 */
export const turningTower = {
  outline: [
    [-12060.8, -4124.8],
    [-12086.6, -4155.1],
    [-12058.3, -4178.9],
    [-12032.6, -4148.5],
  ],
  middle: cayan,
  height: 306.4,
  floors: 73,
  turn: 90,
};

/**
 * `size` in pixels, `eye` and `at` for the camera, `fov` its height in degrees.
 * Shadows are drawn within `reach` metres around `middle`. `lens`: how wide the
 * lens is open, which blurs what is not at the distance of `focus`. `without`:
 * outlines to leave out (place and distance), where the picture draws its own.
 */
const marina = {
  size: [900, 1200],
  middle: [-11500, -3000],
  reach: 6500,
  tower: turningTower,
  /** Ain Dubai: place, and the direction it faces. */
  wheel: [-14227, -4875, 1.386],
  without: [
    [-14243.3, -4754.7, 6],
    [...turningTower.outline[0], 3],
  ],
};
const overTheSea = beside(cayan, 5300, 224, 1180);
const nearTheTower = beside(cayan, 1250, 230, 640);
const focusOnTower = { reach: 1500, middle: [-11900, -4000], far: 16000, lens: 7, focus: [...cayan, 160] };

/** A window high up in The Palm Tower. */
const palmTower = [-12578, -1118, 196];
const overThePalm = {
  eye: palmTower,
  middle: [-13900, 200],
  reach: 3400,
  without: [[palmTower[0], palmTower[1], 60]],
};

/** From the far side of Dubai Creek, just above the water. */
const creekShore = [7250, 8500, 14];
const skyline = { eye: creekShore, middle: [900, 8200], reach: 4600, noParks: true };

const card = { size: [600, 1000], reach: 1800 };
const portrait = (place, distance, bearing, height, lookAt) => ({
  ...card,
  middle: place,
  eye: beside(place, distance, bearing, height),
  at: [...place, lookAt],
});

export const shots = {
  city: { ...marina, eye: overTheSea, at: ahead(overTheSea, 37, 8.6), fov: 43 },
  cityWide: { ...marina, size: [1760, 1100], eye: overTheSea, at: ahead(overTheSea, 36, 9), fov: 36 },
  tower: { ...marina, ...focusOnTower, eye: nearTheTower, at: [...cayan, 150], fov: 29.32 },
  towerWide: {
    ...marina,
    ...focusOnTower,
    size: [1760, 1100],
    eye: nearTheTower,
    at: ahead(nearTheTower, 41, 21.5),
    fov: 28.16,
  },
  palm: { ...overThePalm, size: [900, 1200], at: ahead(palmTower, 303.5, 4), fov: 62 },
  palmWide: { ...overThePalm, size: [1760, 1100], at: ahead(palmTower, 302.5, 4), fov: 48 },
  skyline: { ...skyline, size: [900, 1000], at: ahead(creekShore, 259.7, -4.2), fov: 26 },
  skylineWide: { ...skyline, size: [1600, 760], at: ahead(creekShore, 258, -3.4), fov: 17 },
  burjKhalifa: { ...portrait(burjKhalifa, 1500, 118, 330, 395), fov: 37 },
  atlantisTheRoyal: { ...portrait([-13733.5, 1567], 960, 338, 105, 105), fov: 41 },
  princessTower: { ...portrait([-11895.3, -3954.6], 760, 132, 330, 235), fov: 38 },
};

/**
 * The home behind the window over the Palm, in metres from where one stands:
 * x to the right, y up, the window at z = -depth. Camera and light are those of
 * `palm` and `palmWide`, so the room fits into that view.
 *
 * `bars`: the frames of the window. `chair`: x, z and how far it is turned.
 * `lamp`: x, y, z and its size. `curtains`: from, to, number of folds.
 */
// prettier-ignore
export const rooms = {
  tall: {
    size: [900, 1200], azimuth: 303.5, eye: [0, 1.5, 0], down: 4, fov: 62,
    depth: 3.7, half: 2.05,
    bars: [-0.62, 0.88],
    curtains: [[-2.05, -1.18, 7]],
    chair: [0.98, -2.5, -0.55],
    table: [0.32, -2.72],
    lamp: [0.965, 1.52, -3.25, 0.15],
    rug: [0.7, -2.4, 1.25],
  },
  wide: {
    size: [1760, 1100], azimuth: 302.5, eye: [0, 1.5, 0], down: 4, fov: 48,
    depth: 3.9, half: 3.1,
    bars: [-1.35, 0.35, 1.95],
    curtains: [[-3.1, -2.05, 8]],
    chair: [1.5, -2.75, -0.6],
    table: [0.78, -2.95],
    lamp: [2.0, 1.55, -3.4, 0.17],
    plant: [2.75, -3.2, 1],
    rug: [1.2, -2.7, 1.4],
  },
};
