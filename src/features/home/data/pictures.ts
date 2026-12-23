import type { DubaiLight } from "@/shared/lib/dubai-light";
import type { PictureFiles } from "@/shared/ui/picture";

import atlantisAvif from "../pictures/explore-atlantis.avif";
import atlantisWebp from "../pictures/explore-atlantis.webp";
import burjKhalifaAvif from "../pictures/explore-burj-khalifa.avif";
import burjKhalifaWebp from "../pictures/explore-burj-khalifa.webp";
import creekAvif from "../pictures/explore-creek.avif";
import creekWebp from "../pictures/explore-creek.webp";
import princessTowerAvif from "../pictures/explore-princess-tower.avif";
import princessTowerWebp from "../pictures/explore-princess-tower.webp";
import dayTallAvif from "../pictures/sky-day-tall.avif";
import dayTallWebp from "../pictures/sky-day-tall.webp";
import dayWideAvif from "../pictures/sky-day-wide.avif";
import dayWideWebp from "../pictures/sky-day-wide.webp";
import morningTallAvif from "../pictures/sky-morning-tall.avif";
import morningTallWebp from "../pictures/sky-morning-tall.webp";
import morningWideAvif from "../pictures/sky-morning-wide.avif";
import morningWideWebp from "../pictures/sky-morning-wide.webp";
import nightTallAvif from "../pictures/sky-night-tall.avif";
import nightTallWebp from "../pictures/sky-night-tall.webp";
import nightWideAvif from "../pictures/sky-night-wide.avif";
import nightWideWebp from "../pictures/sky-night-wide.webp";
import sunsetTallAvif from "../pictures/sky-sunset-tall.avif";
import sunsetTallWebp from "../pictures/sky-sunset-tall.webp";
import sunsetWideAvif from "../pictures/sky-sunset-wide.avif";
import sunsetWideWebp from "../pictures/sky-sunset-wide.webp";

/** The skyline from the water in each light, for an upright and for a wide screen. */
const sky: Record<DubaiLight, { tall: PictureFiles; wide: PictureFiles }> = {
  morning: {
    tall: { avif: morningTallAvif.src, webp: morningTallWebp.src },
    wide: { avif: morningWideAvif.src, webp: morningWideWebp.src },
  },
  day: {
    tall: { avif: dayTallAvif.src, webp: dayTallWebp.src },
    wide: { avif: dayWideAvif.src, webp: dayWideWebp.src },
  },
  sunset: {
    tall: { avif: sunsetTallAvif.src, webp: sunsetTallWebp.src },
    wide: { avif: sunsetWideAvif.src, webp: sunsetWideWebp.src },
  },
  night: {
    tall: { avif: nightTallAvif.src, webp: nightTallWebp.src },
    wide: { avif: nightWideAvif.src, webp: nightWideWebp.src },
  },
};

/**
 * The addresses of all skylines as style variables (`--day-tall`,
 * `--day-tall-webp`, …). The stylesheet uses the one that fits the light and the
 * screen, and the browser loads only that one.
 */
export const skyVariables = Object.fromEntries(
  Object.entries(sky).flatMap(([light, shapes]) =>
    Object.entries(shapes).flatMap(([shape, files]) => [
      [`--${light}-${shape}`, `url("${files.avif}")`],
      [`--${light}-${shape}-webp`, `url("${files.webp}")`],
    ]),
  ),
) as React.CSSProperties;

export const explorePictures = {
  creek: { avif: creekAvif.src, webp: creekWebp.src },
  burjKhalifa: { avif: burjKhalifaAvif.src, webp: burjKhalifaWebp.src },
  atlantis: { avif: atlantisAvif.src, webp: atlantisWebp.src },
  princessTower: { avif: princessTowerAvif.src, webp: princessTowerWebp.src },
} satisfies Record<string, PictureFiles>;
