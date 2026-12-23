export type DubaiLight = "morning" | "day" | "sunset" | "night";

/**
 * Which light lies over Dubai at a moment, from how high the sun stands there
 * (good to a tenth of a degree). Home shows the skyline in this light.
 *
 * The boot script carries this function as text, so that the right picture is
 * chosen before the first paint. It may use nothing from outside itself.
 */
export function lightOverDubai(now: number): DubaiLight {
  const rad = Math.PI / 180;
  // Days since noon of 1 January 2000, and where the sun stands among the stars.
  const days = now / 86_400_000 - 10_957.5;
  const orbit = (357.528 + 0.9856003 * days) * rad;
  const sun = (280.46 + 0.9856474 * days + 1.915 * Math.sin(orbit) + 0.02 * Math.sin(2 * orbit)) * rad;
  const tilt = 23.439 * rad;
  const north = Math.asin(Math.sin(tilt) * Math.sin(sun));
  // How far the sun has turned past Dubai's south (55.27° E): negative before noon.
  const turned =
    (18.697374558 + 24.06570982441908 * days) * 15 * rad +
    55.27 * rad -
    Math.atan2(Math.cos(tilt) * Math.sin(sun), Math.cos(sun));
  const height =
    Math.asin(Math.sin(25.2 * rad) * Math.sin(north) + Math.cos(25.2 * rad) * Math.cos(north) * Math.cos(turned)) / rad;

  if (Math.sin(turned) < 0) return height < -3 ? "night" : height < 18 ? "morning" : "day";
  return height > 9 ? "day" : height > -5 ? "sunset" : "night";
}

/** The sky along the upper edge of each picture, for the phone's status bar. */
export const skyColors: Record<DubaiLight, string> = {
  morning: "#7da9cc",
  day: "#689bca",
  sunset: "#9f91aa",
  night: "#0f1f4d",
};
