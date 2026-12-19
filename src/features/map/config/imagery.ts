/**
 * Satellite imagery under the map and the 3D city (docs/DECISIONS.md, ADR-013).
 *
 * - With `NEXT_PUBLIC_MAPTILER_KEY`: MapTiler Satellite. Licensed for
 *   commercial use on MapTiler's plans; restrict the key to our domains.
 * - Without it: Esri World Imagery, keyless. **Development only**: Esri's
 *   terms require an ArcGIS account for production apps. Set the MapTiler key
 *   before launch.
 */
const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY;

export interface ImageryConfig {
  id: "maptiler" | "esri";
  /** XYZ template with {z}/{x}/{y}. */
  tileUrl: string;
  tileSize: 256 | 512;
  maxZoom: number;
  /** HTML for the 2D map's attribution control. */
  attributionHtml: string;
  /** Plain text for the 3D city's credits. */
  attributionText: string;
  developmentOnly: boolean;
}

export const imagery: ImageryConfig = maptilerKey
  ? {
      id: "maptiler",
      tileUrl: `https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=${maptilerKey}`,
      tileSize: 512,
      maxZoom: 20,
      attributionHtml:
        '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">© MapTiler</a>',
      attributionText: "Imagery © MapTiler",
      developmentOnly: false,
    }
  : {
      id: "esri",
      tileUrl:
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      tileSize: 256,
      maxZoom: 19,
      attributionHtml: "Imagery © Esri, Maxar, Earthstar Geographics",
      attributionText: "Imagery © Esri, Maxar, Earthstar Geographics",
      developmentOnly: true,
    };
