/**
 * Every drawn picture of the app: where it goes, which page of `studio/` draws
 * it, and what that page is asked for (`shot` and `light` are in
 * `studio/places.js`). More `passes` make shadows and edges smoother.
 *
 * `quality`: AVIF and WebP. `alpha`: the picture is see-through in places.
 * `fade`: how much of each side fades out, in parts of a hundred. `darkTop`: how
 * much of the app's night colour lies over the top, where the text begins.
 */
const WELCOME = "src/features/onboarding/pictures";
const HOME = "src/features/home/pictures";

/** The same scene for an upright and for a wide screen. */
const both = (file, ask, more, wide) => [
  { file: `${file}-tall`, page: "city", ask, ...more },
  { file: `${file}-wide`, page: "city", ask: { ...ask, shot: `${ask.shot}Wide` }, ...more, ...wide },
];

const welcome = (name, ask, more, wide) =>
  both(`${WELCOME}/${name}`, ask, { quality: [48, 68], ...more }, wide);

const skyline = (name, light) =>
  both(`${HOME}/sky-${name}`, { shot: "skyline", light, passes: 96 }, { quality: [46, 66] });

const card = (name, page, ask, more) => ({
  file: `${HOME}/explore-${name}`,
  page,
  ask,
  quality: [44, 64],
  ...more,
});

export const pictures = [
  ...welcome("city-dusk", { shot: "city", light: "dusk", passes: 96 }),
  ...welcome("city-night", { shot: "city", light: "blueHour", passes: 96 }),
  ...welcome(
    "tower",
    { shot: "tower", light: "blueHour", passes: 224, storeys: "6,12,18,24,30,36,42,48,54,58" },
    { alpha: true, fade: 16, darkTop: 0.72 },
    { fade: 14, darkTop: 0.5 },
  ),
  ...welcome("view-day", { shot: "palm", light: "afternoon", passes: 80 }),
  ...welcome("view-sunset", { shot: "palm", light: "lowSun", passes: 80 }),
  ...["tall", "wide"].map((shot) => ({
    file: `${WELCOME}/room-${shot}`,
    page: "room",
    ask: { shot, light: "lowSun", passes: 224 },
    quality: [48, 68],
    alpha: true,
  })),
  { file: `${WELCOME}/storey`, page: "storey", ask: { passes: 64 }, quality: [48, 68], alpha: true },

  ...skyline("morning", "morning"),
  ...skyline("day", "noon"),
  ...skyline("sunset", "sunset"),
  ...skyline("night", "night"),

  card("creek", "creek", {}, { cut: { left: 0, top: 0, width: 1720, height: 1400 }, width: 860 }),
  card("burj-khalifa", "city", { shot: "burjKhalifa", light: "blueHour", passes: 160 }, { width: 480 }),
  card("atlantis", "city", { shot: "atlantisTheRoyal", light: "lowSun", passes: 160 }, { width: 480 }),
  card("princess-tower", "city", { shot: "princessTower", light: "blueHour", passes: 160 }, { width: 480 }),
];

/** Home's map of prices: a drawing in lines, made without the studio. */
export const map = `${HOME}/dubai.svg`;
