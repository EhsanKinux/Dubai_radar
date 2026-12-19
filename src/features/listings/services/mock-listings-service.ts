import "server-only";

import { bboxContains } from "@/lib/geo";

import { generateSampleListings } from "../data/generate-sample-listings";
import buildingGeometry from "../data/sample-building-geometry.json";
import { assignUnitDetails } from "../data/unit-details";
import {
  sampleAreas,
  sampleBuildings,
  sampleProjects,
  sampleProperties,
} from "../data/sample-listings";
import { maxBedroomsFilter } from "../schemas";
import type { Building, MapListing, Property, SearchFilters } from "../types";
import type { ListingsService } from "./listings-service";

/** Hand-written homes first, so they lead every list. */
const catalogue: Property[] = assignUnitDetails(
  [...sampleProperties, ...generateSampleListings(sampleAreas, sampleBuildings)],
  sampleBuildings,
);

/**
 * Sample buildings with their OpenStreetMap footprint and height
 * (`npm run data:city` writes the geometry file). A building without a match
 * keeps a small square around its point, so it still renders.
 */
const geometry = buildingGeometry as unknown as Record<string, { footprint: [number, number][]; heightMetres: number }>;
const buildings: Building[] = sampleBuildings.map((building) => {
  const match = geometry[building.id];
  if (match) return { ...building, ...match };
  const [lng, lat] = building.location;
  const d = 0.00015;
  return {
    ...building,
    footprint: [[lng - d, lat - d], [lng + d, lat - d], [lng + d, lat + d], [lng - d, lat + d]],
    heightMetres: building.floors * 3.4,
  };
});

const byId = new Map(catalogue.map((property) => [property.id, property]));

function matches(property: Property, filters: SearchFilters): boolean {
  if (property.purpose !== filters.purpose) return false;
  if (filters.type && property.type !== filters.type) return false;
  if (filters.area && property.areaId !== filters.area) return false;

  if (filters.bedrooms !== undefined) {
    const atLeast = filters.bedrooms === maxBedroomsFilter;
    if (atLeast ? property.bedrooms < filters.bedrooms : property.bedrooms !== filters.bedrooms) {
      return false;
    }
  }

  if (filters.query) {
    const haystack = [property.title, property.areaName, property.building, property.view]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    // Every word must appear somewhere, in any order.
    const words = filters.query.toLowerCase().split(/\s+/);
    if (!words.every((word) => haystack.includes(word))) return false;
  }

  return true;
}

function toMapListing(property: Property): MapListing {
  return {
    id: property.id,
    location: property.location,
    purpose: property.purpose,
    type: property.type,
    price: property.price,
    pricePerSqft: Math.round(property.price / property.sizeSqft),
    bedrooms: property.bedrooms,
    buildingId: property.buildingId,
  };
}

/** Reads the in-repo sample catalogue. Stands in for the real API. */
export const mockListingsService: ListingsService = {
  async getFeatured(purpose) {
    return catalogue.filter((property) => property.featured && property.purpose === purpose);
  },

  async getAreas() {
    return sampleAreas.map((area) => ({
      ...area,
      homeCount: catalogue.filter((property) => property.areaId === area.id).length,
    }));
  },

  async getBuildings() {
    return buildings.map((building) => {
      const homes = catalogue.filter((property) => property.buildingId === building.id);
      return {
        ...building,
        homeCount: homes.length,
        homeCounts: {
          buy: homes.filter((home) => home.purpose === "buy").length,
          rent: homes.filter((home) => home.purpose === "rent").length,
        },
      };
    });
  },

  async getProjects() {
    return sampleProjects;
  },

  async search(filters, limit) {
    const found = catalogue.filter((property) => matches(property, filters));
    return { properties: found.slice(0, limit), total: found.length };
  },

  async getProperty(id) {
    return byId.get(id) ?? null;
  },

  async getProperties(ids) {
    return ids.flatMap((id) => byId.get(id) ?? []);
  },

  async getBuildingProperties(buildingId, filters) {
    return catalogue.filter(
      (property) => property.buildingId === buildingId && matches(property, filters),
    );
  },

  async getMapListings(bbox, filters) {
    return catalogue
      .filter((property) => bboxContains(bbox, property.location) && matches(property, filters))
      .map(toMapListing);
  },

  async getPropertyIds() {
    // The hand-written homes are prerendered; generated ones render on demand.
    return sampleProperties.map((property) => property.id);
  },
};
