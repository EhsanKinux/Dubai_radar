import type { CesiumWidget, ImageryLayer } from "cesium";

import { imagery } from "../../config/imagery";
import type { Cesium } from "./cesium-loader";

/**
 * Puts the same satellite imagery as the 2D map on the 3D globe (ADR-013),
 * so both views show the real ground. Returns the layer so a provider can
 * remove it again.
 */
export function addSatelliteImagery(Cesium: Cesium, widget: CesiumWidget): ImageryLayer {
  const provider = new Cesium.UrlTemplateImageryProvider({
    url: imagery.tileUrl,
    tileWidth: imagery.tileSize,
    tileHeight: imagery.tileSize,
    maximumLevel: imagery.maxZoom,
    credit: new Cesium.Credit(imagery.attributionText),
  });
  return widget.scene.imageryLayers.addImageryProvider(provider);
}
