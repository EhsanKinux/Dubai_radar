import type { Color, Primitive, Scene } from "cesium";

import { distanceMetres, type LngLat } from "@/lib/geo";

import { mapConfig } from "../../config/map-config";
import type { MapPalette } from "../../lib/map-palette";
import { cityConfig } from "../config";
import type { Cesium } from "../lib/cesium-loader";
import { addSatelliteImagery } from "../lib/imagery";
import type { CityLayer, CityProvider } from "./types";

/** Shape written by `scripts/fetch-city-data.mjs`. Rings are flat [lng, lat, …]. */
interface OsmCityData {
  attribution: string;
  buildings: { id: number; name?: string; height: number; minHeight: number; ring: number[] }[];
}

interface Footprint {
  ring: number[];
  bbox: [number, number, number, number];
  centroid: LngLat;
}

const BUILDING_ID_PREFIX = "osm-building:";

function footprintOf(ring: number[]): Footprint {
  const bbox: Footprint["bbox"] = [Infinity, Infinity, -Infinity, -Infinity];
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length; i += 2) {
    bbox[0] = Math.min(bbox[0], ring[i]);
    bbox[1] = Math.min(bbox[1], ring[i + 1]);
    bbox[2] = Math.max(bbox[2], ring[i]);
    bbox[3] = Math.max(bbox[3], ring[i + 1]);
    x += ring[i];
    y += ring[i + 1];
  }
  const count = ring.length / 2;
  return { ring, bbox, centroid: [x / count, y / count] };
}

function containsPoint({ ring, bbox }: Footprint, [x, y]: LngLat): boolean {
  if (x < bbox[0] || x > bbox[2] || y < bbox[1] || y > bbox[3]) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Every footprint at a location: those containing it, else the nearest close by. */
function findFootprints(footprints: Footprint[], location: LngLat): number[] {
  const inside = footprints.flatMap((footprint, index) => (containsPoint(footprint, location) ? index : []));
  if (inside.length > 0) return inside;
  let best = -1;
  let bestDistance: number = mapConfig.buildingMatchMetres;
  footprints.forEach((footprint, index) => {
    const distance = distanceMetres(location, footprint.centroid);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best === -1 ? [] : [best];
}

/** Runs `callback` once the primitive has finished building its geometry. */
function whenReady(scene: Scene, primitive: Primitive, callback: () => void) {
  if (primitive.ready) return callback();
  const remove = scene.postRender.addEventListener(() => {
    if (!primitive.ready) return;
    remove();
    callback();
  });
}

interface Colors {
  building: Color;
  home: Color;
  selected: Color;
}

function colorsFor(Cesium: Cesium, palette: MapPalette): Colors {
  const css = (value: string) => Cesium.Color.fromCssColorString(value);
  return {
    // Opaque: towers write depth, so view cones behind them can be drawn
    // fainter instead of vanishing (ADR-014, 2026-11-19).
    building: css(palette.building),
    // Towers with homes listed carry a hint of sand.
    home: Cesium.Color.lerp(css(palette.building), css(palette.highlight), 0.45, new Cesium.Color()),
    selected: Cesium.Color.lerp(css(palette.building), css(palette.highlight), 0.8, new Cesium.Color()),
  };
}

/**
 * The keyless city: OpenStreetMap footprints extruded to their tagged heights,
 * standing on satellite imagery. Not photorealistic, but accurate in shape and
 * height, and the same buildings as the 2D map.
 */
export const osmProvider: CityProvider = {
  id: "osm",
  attribution: "Buildings © OpenStreetMap contributors",

  async load({ Cesium, widget, palette, homeBuildings }) {
    const response = await fetch(cityConfig.osmDataUrl);
    if (!response.ok) throw new Error(`City data answered ${response.status}`);
    const data = (await response.json()) as OsmCityData;

    const { scene } = widget;
    const colors = colorsFor(Cesium, palette);
    const imageryLayer = addSatelliteImagery(Cesium, widget);

    const footprints = data.buildings.map((building) => footprintOf(building.ring));
    const homeIndices = new Set(homeBuildings.flatMap((location) => findFootprints(footprints, location)));
    const baseColorOf = (index: number) => (homeIndices.has(index) ? colors.home : colors.building);

    const buildings = scene.primitives.add(
      new Cesium.Primitive({
        geometryInstances: data.buildings.map(
          (building, index) =>
            new Cesium.GeometryInstance({
              id: `${BUILDING_ID_PREFIX}${index}`,
              geometry: new Cesium.PolygonGeometry({
                polygonHierarchy: new Cesium.PolygonHierarchy(
                  Cesium.Cartesian3.fromDegreesArray(building.ring),
                ),
                height: building.minHeight,
                extrudedHeight: building.height,
                vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
              }),
              attributes: {
                color: Cesium.ColorGeometryInstanceAttribute.fromColor(baseColorOf(index)),
              },
            }),
        ),
        appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }),
        asynchronous: true,
      }),
    ) as Primitive;

    const setColor = (index: number, color: Color) => {
      const attributes = buildings.getGeometryInstanceAttributes(`${BUILDING_ID_PREFIX}${index}`);
      if (attributes) attributes.color = Cesium.ColorGeometryInstanceAttribute.toValue(color);
    };

    let selected: number[] = [];
    whenReady(scene, buildings, () => scene.requestRender());

    return {
      identify(picked) {
        const id = (picked as { id?: unknown } | undefined)?.id;
        if (typeof id !== "string" || !id.startsWith(BUILDING_ID_PREFIX)) return null;
        const index = Number(id.slice(BUILDING_ID_PREFIX.length));
        const building = data.buildings[index];
        if (!building) return null;
        return { location: footprints[index].centroid, heightMetres: building.height, name: building.name };
      },

      highlight(location) {
        const next = location ? findFootprints(footprints, location) : [];
        whenReady(scene, buildings, () => {
          for (const index of selected) setColor(index, baseColorOf(index));
          // Selected towers turn sand; their floors, apartments and cones are
          // drawn outside the walls.
          for (const index of next) setColor(index, colors.selected);
          selected = next;
          scene.requestRender();
        });
        return true;
      },

      destroy() {
        if (!buildings.isDestroyed()) scene.primitives.remove(buildings);
        if (imageryLayer) scene.imageryLayers.remove(imageryLayer);
      },
    } satisfies CityLayer;
  },
};
