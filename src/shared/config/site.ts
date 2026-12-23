/**
 * Brand constants that must be readable outside React (manifest, metadata,
 * icons, service worker). User-facing copy lives in `src/shared/i18n/messages`.
 */
export const siteConfig = {
  name: "Dubai Radar",
  shortName: "Dubai Radar",
  description:
    "Explore Dubai homes for rent and sale on a live map, building by building, floor by floor.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** Fixed brand colours. Theme tokens live in `src/app/globals.css`. */
  colors: {
    night: "#060a13",
    sand: "#d9b36c",
    ivory: "#f3eee4",
    paper: "#faf7f1",
  },
} as const;
