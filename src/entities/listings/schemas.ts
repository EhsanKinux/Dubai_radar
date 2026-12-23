import { z } from "zod";

export const listingPurposes = ["buy", "rent"] as const;
export const propertyTypes = ["apartment", "villa", "townhouse", "penthouse"] as const;

/** Highest value of the bedrooms filter; it means "this many or more". */
export const maxBedroomsFilter = 4;

/** [longitude, latitude] in WGS 84 degrees. */
const lngLatSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

const photoSchema = z.object({
  src: z.string(),
  alt: z.string(),
});

/**
 * A listing as the app shows it. Also the shape stored on the device for
 * saved and recently viewed homes, so snapshots are parsed with this on read
 * and anything written by an older build is dropped instead of crashing.
 */
export const propertySchema = z.object({
  id: z.string(),
  title: z.string(),
  purpose: z.enum(listingPurposes),
  type: z.enum(propertyTypes),
  areaId: z.string(),
  areaName: z.string(),
  /** Display name of the building, for apartments and penthouses. */
  building: z.string().optional(),
  buildingId: z.string().optional(),
  location: lngLatSchema,
  /** AED. For rentals this is the yearly rent, as Dubai listings quote it. */
  price: z.number(),
  /** 0 is a studio. */
  bedrooms: z.number().int().min(0),
  bathrooms: z.number().int().min(1),
  sizeSqft: z.number(),
  floor: z.number().int().optional(),
  /** Apartment number, e.g. "2304". Unique within its building. */
  unitNumber: z.string().optional(),
  /** Compass bearing the main windows face, degrees from north (ADR-014). */
  facing: z.number().min(0).max(360).optional(),
  /** What the home looks out on, e.g. "Burj Khalifa". */
  view: z.string().optional(),
  photo: photoSchema,
  hasTour3d: z.boolean(),
  featured: z.boolean(),
  description: z.string(),
  agency: z.string(),
});

/**
 * What the search screen can filter by. Every field has a default so a bare
 * `/search` is valid, and bad values in a shared link fall back instead of
 * failing the page.
 */
export const searchFiltersSchema = z.object({
  query: z.string().trim().max(80).catch(""),
  purpose: z.enum(listingPurposes).catch("buy"),
  type: z.enum(propertyTypes).optional().catch(undefined),
  bedrooms: z.coerce.number().int().min(0).max(maxBedroomsFilter).optional().catch(undefined),
  area: z.string().max(40).optional().catch(undefined),
});

/** How many results one page of search shows; "Show more" adds another page. */
export const searchPageSize = 24;

/** The most results a search link may ask for at once. */
export const maxSearchLimit = 240;
