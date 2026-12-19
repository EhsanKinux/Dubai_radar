import type { CesiumWidget, LabelCollection, PointPrimitiveCollection, PolylineCollection, Primitive } from "cesium";

import { messages } from "@/i18n";

import type { MapPalette } from "../../lib/map-palette";
import { outsetFootprint, type BuildingFocus } from "../../lib/unit-geometry";
import type { Cesium } from "./cesium-loader";

/** Ids on picked apartment markers, so a tap selects that apartment. */
export const UNIT_MARKER_PREFIX = "unit:";

/** Floor bands sit this far outside the walls, so they don't flicker into them. */
const BAND_OUTSET_METRES = 1.2;

export interface UnitOverlays {
  set(focus: BuildingFocus | null): void;
  destroy(): void;
}

/**
 * The selected building's listed apartments in the 3D city (ADR-014): a sand
 * band around each listed floor, a marker on the facade where each apartment's
 * windows are, and a translucent cone for what it looks at. The focused
 * apartment's cone is brighter and outlined, with its number beside it.
 * Where a tower stands in front of a cone, that part is drawn fainter
 * (depth-fail appearance) instead of being hidden; towers are not faded.
 */
export function createUnitOverlays(Cesium: Cesium, widget: CesiumWidget, palette: MapPalette): UnitOverlays {
  const { scene } = widget;
  const css = (value: string) => Cesium.Color.fromCssColorString(value);
  const accent = css(palette.accent);
  const highlight = css(palette.highlight);
  const signal = css(palette.signal);
  const white = Cesium.Color.WHITE;
  const fontFamily = getComputedStyle(document.body).fontFamily;

  const points = scene.primitives.add(new Cesium.PointPrimitiveCollection()) as PointPrimitiveCollection;
  const labels = scene.primitives.add(new Cesium.LabelCollection()) as LabelCollection;
  const outlines = scene.primitives.add(new Cesium.PolylineCollection()) as PolylineCollection;
  let bands: Primitive | null = null;
  let cones: Primitive | null = null;

  const removePrimitive = (primitive: Primitive | null) => {
    if (primitive && !primitive.isDestroyed()) scene.primitives.remove(primitive);
  };

  function clear() {
    points.removeAll();
    labels.removeAll();
    outlines.removeAll();
    removePrimitive(bands);
    removePrimitive(cones);
    bands = null;
    cones = null;
  }

  function set(focus: BuildingFocus | null) {
    clear();
    if (!focus || focus.units.length === 0) {
      scene.requestRender();
      return;
    }

    const band = outsetFootprint(focus.building.footprint, BAND_OUTSET_METRES);
    const bandPositions = Cesium.Cartesian3.fromDegreesArray(band.flatMap(([lng, lat]) => [lng, lat]));
    const floors = new Map(focus.units.map((unit) => [unit.floor, unit]));

    bands = scene.primitives.add(
      new Cesium.Primitive({
        geometryInstances: [...floors.values()].map(
          (unit) =>
            new Cesium.GeometryInstance({
              geometry: new Cesium.PolygonGeometry({
                polygonHierarchy: new Cesium.PolygonHierarchy(bandPositions),
                height: unit.floorBase,
                extrudedHeight: unit.floorTop,
                vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
              }),
              attributes: {
                color: Cesium.ColorGeometryInstanceAttribute.fromColor(highlight.withAlpha(0.85)),
              },
            }),
        ),
        appearance: new Cesium.PerInstanceColorAppearance({ translucent: true, closed: true }),
        asynchronous: false,
      }),
    ) as Primitive;

    cones = scene.primitives.add(
      new Cesium.Primitive({
        geometryInstances: focus.units.map((unit) => {
          const focused = unit.propertyId === focus.focusPropertyId;
          return new Cesium.GeometryInstance({
            geometry: new Cesium.PolygonGeometry({
              polygonHierarchy: new Cesium.PolygonHierarchy(
                Cesium.Cartesian3.fromDegreesArrayHeights(
                  unit.cone.flatMap(([lng, lat]) => [lng, lat, unit.windowHeight]),
                ),
              ),
              perPositionHeight: true,
              vertexFormat: Cesium.PerInstanceColorAppearance.FLAT_VERTEX_FORMAT,
            }),
            attributes: {
              color: Cesium.ColorGeometryInstanceAttribute.fromColor(
                focused ? highlight.withAlpha(0.6) : signal.withAlpha(focus.focusPropertyId ? 0.07 : 0.4),
              ),
              // Behind a tower the cone stays, fainter, rather than vanishing.
              depthFailColor: Cesium.ColorGeometryInstanceAttribute.fromColor(
                focused ? highlight.withAlpha(0.32) : signal.withAlpha(focus.focusPropertyId ? 0 : 0.18),
              ),
            },
          });
        }),
        appearance: new Cesium.PerInstanceColorAppearance({ flat: true, translucent: true }),
        depthFailAppearance: new Cesium.PerInstanceColorAppearance({ flat: true, translucent: true }),
        asynchronous: false,
      }),
    ) as Primitive;

    for (const unit of focus.units) {
      const focused = unit.propertyId === focus.focusPropertyId;
      const [lng, lat] = unit.facade;
      const position = Cesium.Cartesian3.fromDegrees(lng, lat, unit.windowHeight);
      const id = `${UNIT_MARKER_PREFIX}${unit.propertyId}`;

      points.add({
        position,
        pixelSize: focused ? 18 : 13,
        color: focused ? accent : signal,
        outlineColor: white,
        outlineWidth: 2.5,
        // The focused apartment stays visible even on a facade turned away.
        disableDepthTestDistance: focused ? Number.POSITIVE_INFINITY : undefined,
        id,
      });

      if (focused) {
        const edge = [unit.cone[0], ...unit.cone.slice(1), unit.cone[0]];
        outlines.add({
          positions: Cesium.Cartesian3.fromDegreesArrayHeights(
            edge.flatMap(([edgeLng, edgeLat]) => [edgeLng, edgeLat, unit.windowHeight]),
          ),
          width: 2.5,
          // White rim, as on the 2D map: reads on desert and water alike.
          material: Cesium.Material.fromType("Color", { color: white }),
        });
        labels.add({
          position,
          text: messages.map.unit.label(unit.unitNumber, unit.floor),
          font: `600 13px ${fontFamily}`,
          fillColor: Cesium.Color.fromCssColorString(palette.foreground),
          showBackground: true,
          backgroundColor: white.withAlpha(0.92),
          backgroundPadding: new Cesium.Cartesian2(8, 5),
          pixelOffset: new Cesium.Cartesian2(0, -20),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          id,
        });
      }
    }
    scene.requestRender();
  }

  return {
    set,
    destroy() {
      clear();
      for (const collection of [points, labels, outlines]) {
        if (!collection.isDestroyed()) scene.primitives.remove(collection);
      }
    },
  };
}
