/**
 * Browser storage keys. The pre-paint boot script (`src/shared/lib/boot-script.ts`)
 * reads these before React loads, so they must stay plain strings.
 */
export const storageKeys = {
  /** localStorage: "light" | "dark" | "system". Absent means dark. */
  theme: "dr:theme",
  /** localStorage: "1" once the intro has been finished or skipped. */
  onboarded: "dr:onboarded",
  /** sessionStorage: "1" once the splash has played in this session. */
  splashSeen: "dr:splash",
  /** localStorage: epoch ms when the suggestion to install was last closed. */
  installDismissedAt: "dr:install-dismissed",
  /** localStorage: the day of the first visit, to notice a later one. */
  firstVisitDay: "dr:first-visit",
  /** localStorage: "1" once this browser has installed the app. */
  installed: "dr:installed",
  /** sessionStorage: "1" once installing was suggested in this session. */
  installSuggested: "dr:install-suggested",
  /** localStorage: JSON of the map's layer toggles (a per-device preference). */
  mapLayers: "dr:map-layers",
  /** localStorage: JSON of the buildings opened last (`entities/catalogue/lib/recent-buildings.ts`). */
  recentBuildings: "dr:recent-buildings",
} as const;
