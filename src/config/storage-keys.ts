/**
 * Browser storage keys. The pre-paint boot script (`src/lib/boot-script.ts`)
 * reads these before React loads, so they must stay plain strings.
 */
export const storageKeys = {
  /** localStorage: "light" | "dark" | "system". Absent means dark. */
  theme: "dr:theme",
  /** localStorage: "1" once the intro has been finished or skipped. */
  onboarded: "dr:onboarded",
  /** sessionStorage: "1" once the splash has played in this session. */
  splashSeen: "dr:splash",
  /** localStorage: epoch ms when the install card was last dismissed. */
  installDismissedAt: "dr:install-dismissed",
  /** localStorage: JSON of the map's layer toggles (a per-device preference). */
  mapLayers: "dr:map-layers",
} as const;
