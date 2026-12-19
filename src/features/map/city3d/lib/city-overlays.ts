import type { CesiumWidget, Color, GroundPolylinePrimitive, LabelCollection, PointPrimitiveCollection, PolylineCollection } from "cesium";

import type { AreaSummary, BuildingSummary, ListingPurpose } from "@/features/listings/types";
import { messages } from "@/i18n";
import type { LngLat } from "@/lib/geo";

import type { MapPalette } from "../../lib/map-palette";
import type { Cesium } from "./cesium-loader";

/** Metres per storey, to place a marker just above a building's roof. */
const METRES_PER_FLOOR = 3.4;
const MARKER_CLEARANCE_METRES = 30;

/** Ids on picked overlay objects, so a tap on a marker selects its building. */
export const HOME_MARKER_PREFIX = "home-building:";

export interface CityOverlays {
  /** Pins for buildings with homes for this purpose (buy or rent). */
  setHomeBuildings(buildings: BuildingSummary[], purpose: ListingPurpose): void;
  setCommunities(areas: AreaSummary[], activeAreaId?: string): void;
  /** Draws the selection marker, for providers that can't highlight a building. */
  setMarker(location: LngLat | null): void;
  destroy(): void;
}

function markerHeight(building: BuildingSummary) {
  return building.floors * METRES_PER_FLOOR + MARKER_CLEARANCE_METRES;
}

/**
 * What the app draws on top of any city provider: a pin and a label over each
 * building with homes, community outlines on the ground, and a selection
 * marker. Positions come from our own data, never from the 3D model, so every
 * marker maps to a real building id (brief, section D).
 */
export function createCityOverlays(Cesium: Cesium, widget: CesiumWidget, palette: MapPalette): CityOverlays {
  const { scene } = widget;
  const css = (value: string) => Cesium.Color.fromCssColorString(value);
  const fontFamily = getComputedStyle(document.body).fontFamily;

  const stems = scene.primitives.add(new Cesium.PolylineCollection()) as PolylineCollection;
  const points = scene.primitives.add(new Cesium.PointPrimitiveCollection()) as PointPrimitiveCollection;
  const labels = scene.primitives.add(new Cesium.LabelCollection()) as LabelCollection;
  const marker = scene.primitives.add(new Cesium.PolylineCollection()) as PolylineCollection;
  let communities: GroundPolylinePrimitive | null = null;

  let homeBuildings: BuildingSummary[] = [];
  let purpose: ListingPurpose = "buy";
  let areas: AreaSummary[] = [];
  let activeArea: string | undefined;
  let markerAt: LngLat | null = null;

  function drawHomes() {
    stems.removeAll();
    points.removeAll();
    labels.removeAll();
    const accent = css(palette.accent);
    const background = css(palette.background).withAlpha(0.88);

    for (const building of homeBuildings) {
      const count = building.homeCounts[purpose];
      if (count === 0) continue;
      const [lng, lat] = building.location;
      const top = Cesium.Cartesian3.fromDegrees(lng, lat, markerHeight(building));
      const id = `${HOME_MARKER_PREFIX}${building.id}`;

      stems.add({
        positions: [Cesium.Cartesian3.fromDegrees(lng, lat, 0), top],
        width: 1.5,
        material: Cesium.Material.fromType("Color", { color: accent.withAlpha(0.8) }),
        id,
      });
      points.add({
        position: top,
        pixelSize: 11,
        color: accent,
        outlineColor: background,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        id,
      });
      labels.add({
        position: top,
        text: `${building.name}\n${messages.listings.homeCountFor[purpose](count)}`,
        font: `600 13px ${fontFamily}`,
        fillColor: css(palette.foreground),
        showBackground: true,
        backgroundColor: background,
        backgroundPadding: new Cesium.Cartesian2(8, 5),
        pixelOffset: new Cesium.Cartesian2(0, -14),
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
        // Keep labels readable and uncluttered: only when reasonably close.
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 9000),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        id,
      });
    }
    declutter();
  }

  /**
   * Cesium doesn't keep labels apart, so neighbouring towers' labels stack on
   * top of each other. After each camera move, hide any label that would
   * overlap one already placed, placing buildings with more homes first.
   * The pins stay, so every building can still be tapped.
   */
  function declutter() {
    const placed: { left: number; right: number; top: number; bottom: number }[] = [];
    const order = Array.from({ length: labels.length }, (_, index) => labels.get(index)).sort(
      (a, b) => labelCount(b.text) - labelCount(a.text),
    );
    for (const label of order) {
      const anchor = Cesium.SceneTransforms.worldToWindowCoordinates(scene, label.position);
      if (!anchor) {
        label.show = false;
        continue;
      }
      // Size estimated from the text; exact enough for keeping labels apart.
      const lines = label.text.split("\n");
      const width = Math.max(...lines.map((line) => line.length)) * 7.4 + 20;
      const height = lines.length * 17 + 12;
      const box = {
        left: anchor.x - width / 2,
        right: anchor.x + width / 2,
        top: anchor.y - 14 - height,
        bottom: anchor.y - 14,
      };
      const overlaps = placed.some(
        (other) =>
          box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top,
      );
      label.show = !overlaps;
      if (!overlaps) placed.push(box);
    }
    scene.requestRender();
  }

  /** The home count at the start of a label's second line. */
  function labelCount(text: string): number {
    return Number.parseInt(text.split("\n")[1] ?? "0", 10) || 0;
  }

  widget.camera.percentageChanged = 0.02;
  const removeCameraListener = widget.camera.changed.addEventListener(declutter);
  const removeMoveEndListener = widget.camera.moveEnd.addEventListener(declutter);

  function drawCommunities() {
    if (communities && !communities.isDestroyed()) scene.primitives.remove(communities);
    communities = null;
    if (areas.length === 0) return;
    const accent = css(palette.highlight);
    communities = scene.primitives.add(
      new Cesium.GroundPolylinePrimitive({
        geometryInstances: areas.map(
          (area) =>
            new Cesium.GeometryInstance({
              id: `community:${area.id}`,
              geometry: new Cesium.GroundPolylineGeometry({
                positions: Cesium.Cartesian3.fromDegreesArray(
                  [...area.boundary, area.boundary[0]].flatMap(([lng, lat]) => [lng, lat]),
                ),
                width: area.id === activeArea ? 4 : 2,
              }),
              attributes: {
                color: Cesium.ColorGeometryInstanceAttribute.fromColor(
                  accent.withAlpha(area.id === activeArea ? 0.95 : 0.5),
                ),
              },
            }),
        ),
        appearance: new Cesium.PolylineColorAppearance(),
        asynchronous: true,
      }),
    ) as GroundPolylinePrimitive;
    scene.requestRender();
  }

  function drawMarker() {
    marker.removeAll();
    if (markerAt) {
      const [lng, lat] = markerAt;
      const color: Color = css(palette.accent);
      marker.add({
        positions: [Cesium.Cartesian3.fromDegrees(lng, lat, 0), Cesium.Cartesian3.fromDegrees(lng, lat, 420)],
        width: 4,
        material: Cesium.Material.fromType("PolylineGlow", { color, glowPower: 0.25 }),
      });
    }
    scene.requestRender();
  }

  return {
    setHomeBuildings(next, nextPurpose) {
      homeBuildings = next;
      purpose = nextPurpose;
      drawHomes();
    },
    setCommunities(next, activeAreaId) {
      areas = next;
      activeArea = activeAreaId;
      drawCommunities();
    },
    setMarker(location) {
      markerAt = location;
      drawMarker();
    },
    destroy() {
      removeCameraListener();
      removeMoveEndListener();
      for (const primitive of [stems, points, labels, marker, communities]) {
        if (primitive && !primitive.isDestroyed()) scene.primitives.remove(primitive);
      }
    },
  };
}
