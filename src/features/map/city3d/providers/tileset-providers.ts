import type { Cesium3DTileset } from "cesium";

import { cityConfig } from "../config";
import type { Cesium } from "../lib/cesium-loader";
import { addSatelliteImagery } from "../lib/imagery";
import type { CityContext, CityLayer, CityProvider } from "./types";

/**
 * Providers that stream 3D Tiles. They share one surface: the tileset is the
 * city; a tap is identified by the surface point under it (and the feature's
 * name where the tileset has per-building features); selection is drawn by
 * the view as a marker, since a photogrammetry mesh has no separate buildings.
 */
function tilesetLayer({ Cesium, widget }: CityContext, tileset: Cesium3DTileset): CityLayer {
  const { scene } = widget;
  scene.primitives.add(tileset);

  return {
    identify(picked, position) {
      if (!position) return null;
      const feature = picked instanceof Cesium.Cesium3DTileFeature ? picked : null;
      const name = feature?.getProperty("name");
      return { location: position, name: typeof name === "string" ? name : undefined };
    },
    highlight: () => false,
    destroy() {
      if (!tileset.isDestroyed()) scene.primitives.remove(tileset);
    },
  };
}

/** Removes the plain globe: these tilesets bring their own ground. */
function hideGlobe(Cesium: Cesium, context: CityContext) {
  const { scene } = context.widget;
  scene.globe.show = false;
  scene.skyAtmosphere = new Cesium.SkyAtmosphere();
}

/**
 * Google Photorealistic 3D Tiles: the Google Earth look, Dubai included.
 * Terms: Google attribution must stay visible (Cesium shows it in the credit
 * area), tiles may not be cached beyond the session (so no offline), usage is
 * metered per root-tile request, and Google's terms restrict use alongside
 * non-Google geocoders. Review the Map Tiles API terms before launch.
 */
export const googleProvider: CityProvider = {
  id: "google",
  attribution: "3D city © Google",
  async load(context) {
    const { Cesium } = context;
    const tileset = await Cesium.createGooglePhotorealistic3DTileset({
      key: cityConfig.googleApiKey,
      onlyUsingWithGoogleGeocoder: true,
    });
    hideGlobe(Cesium, context);
    return tilesetLayer(context, tileset);
  },
};

/**
 * Cesium OSM Buildings over Cesium World Terrain and imagery, from Cesium
 * ion. The free Community plan is for non-commercial use only.
 */
export const ionProvider: CityProvider = {
  id: "ion",
  attribution: "Buildings © OpenStreetMap contributors, via Cesium ion",
  async load(context) {
    const { Cesium, widget } = context;
    Cesium.Ion.defaultAccessToken = cityConfig.ionToken ?? "";
    const [tileset, terrain, imagery] = await Promise.all([
      Cesium.createOsmBuildingsAsync(),
      Cesium.createWorldTerrainAsync(),
      Cesium.IonImageryProvider.fromAssetId(2),
    ]);
    widget.scene.terrainProvider = terrain;
    widget.scene.imageryLayers.addImageryProvider(imagery);
    return tilesetLayer(context, tileset);
  },
};

/**
 * Our own hosted 3D Tiles: photogrammetry or models we license, convert and
 * serve ourselves. The long-term option for a Dubai dataset we control.
 */
export const hostedTilesetProvider: CityProvider = {
  id: "tileset",
  attribution: "3D city © Dubai Radar",
  async load(context) {
    const { Cesium } = context;
    const tileset = await Cesium.Cesium3DTileset.fromUrl(cityConfig.tilesetUrl ?? "");
    // Our tiles carry buildings only; the ground is the same satellite imagery.
    addSatelliteImagery(Cesium, context.widget);
    return tilesetLayer(context, tileset);
  },
};
