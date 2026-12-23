import type { PictureFiles } from "@/shared/ui/picture";

import cityDuskTallAvif from "../pictures/city-dusk-tall.avif";
import cityDuskTallWebp from "../pictures/city-dusk-tall.webp";
import cityDuskWideAvif from "../pictures/city-dusk-wide.avif";
import cityDuskWideWebp from "../pictures/city-dusk-wide.webp";
import cityNightTallAvif from "../pictures/city-night-tall.avif";
import cityNightTallWebp from "../pictures/city-night-tall.webp";
import cityNightWideAvif from "../pictures/city-night-wide.avif";
import cityNightWideWebp from "../pictures/city-night-wide.webp";
import towerTallAvif from "../pictures/tower-tall.avif";
import towerTallWebp from "../pictures/tower-tall.webp";
import towerWideAvif from "../pictures/tower-wide.avif";
import towerWideWebp from "../pictures/tower-wide.webp";
import viewDayTallAvif from "../pictures/view-day-tall.avif";
import viewDayTallWebp from "../pictures/view-day-tall.webp";
import viewDayWideAvif from "../pictures/view-day-wide.avif";
import viewDayWideWebp from "../pictures/view-day-wide.webp";
import viewSunsetTallAvif from "../pictures/view-sunset-tall.avif";
import viewSunsetTallWebp from "../pictures/view-sunset-tall.webp";
import viewSunsetWideAvif from "../pictures/view-sunset-wide.avif";
import viewSunsetWideWebp from "../pictures/view-sunset-wide.webp";
import roomTallAvif from "../pictures/room-tall.avif";
import roomTallWebp from "../pictures/room-tall.webp";
import roomWideAvif from "../pictures/room-wide.avif";
import roomWideWebp from "../pictures/room-wide.webp";
import storeyAvif from "../pictures/storey.avif";
import storeyWebp from "../pictures/storey.webp";

/** The same scene for an upright and for a wide screen. */
export interface ScenePictures {
  tall: PictureFiles;
  wide: PictureFiles;
}

export const flightPictures = {
  cityDusk: {
    tall: { avif: cityDuskTallAvif.src, webp: cityDuskTallWebp.src },
    wide: { avif: cityDuskWideAvif.src, webp: cityDuskWideWebp.src },
  },
  cityNight: {
    tall: { avif: cityNightTallAvif.src, webp: cityNightTallWebp.src },
    wide: { avif: cityNightWideAvif.src, webp: cityNightWideWebp.src },
  },
  tower: {
    tall: { avif: towerTallAvif.src, webp: towerTallWebp.src },
    wide: { avif: towerWideAvif.src, webp: towerWideWebp.src },
  },
  viewDay: {
    tall: { avif: viewDayTallAvif.src, webp: viewDayTallWebp.src },
    wide: { avif: viewDayWideAvif.src, webp: viewDayWideWebp.src },
  },
  viewSunset: {
    tall: { avif: viewSunsetTallAvif.src, webp: viewSunsetTallWebp.src },
    wide: { avif: viewSunsetWideAvif.src, webp: viewSunsetWideWebp.src },
  },
  room: {
    tall: { avif: roomTallAvif.src, webp: roomTallWebp.src },
    wide: { avif: roomWideAvif.src, webp: roomWideWebp.src },
  },
} satisfies Record<string, ScenePictures>;

export const storeyPicture: PictureFiles = { avif: storeyAvif.src, webp: storeyWebp.src };
