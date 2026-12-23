import { z } from "zod";

/** A registered price, as the Saved tab shows it. */
const priceSchema = z.object({
  aedPerSqft: z.number(),
  /** The middle price; for rents, a year. The map does not know it. */
  medianAed: z.number().optional(),
  records: z.number().int(),
});

/**
 * What the device keeps about a saved thing, so the Saved tab works offline.
 * Parsed on read: a copy written by an older build is dropped, not shown wrong.
 */
export const savedItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("building"),
    /** The building's slug. */
    id: z.string().min(1).max(200),
    name: z.string(),
    areaName: z.string(),
    /** `residential`, `commercial`…; the map does not know it. */
    use: z.string().optional(),
    floors: z.number().optional(),
    heightMetres: z.number().optional(),
    completedYear: z.number().optional(),
    buy: priceSchema.optional(),
    rent: priceSchema.optional(),
  }),
  z.object({
    kind: z.literal("home"),
    id: z.string().min(1).max(200),
    name: z.string(),
    areaName: z.string(),
    purpose: z.enum(["buy", "rent"]),
    /** AED; for rents, a year. */
    price: z.number(),
    bedrooms: z.number().int(),
    bathrooms: z.number().int().optional(),
    sizeSqft: z.number().optional(),
    /** False once the ad has ended. */
    listed: z.boolean(),
  }),
]);

export const savedChangeSchema = z.object({
  kind: z.enum(["building", "home"]),
  id: z.string().min(1).max(200),
  action: z.enum(["save", "remove"]),
  secondsAgo: z.number().int().min(0),
});

/** The most changes one request may carry (backend BE-035). */
export const maxChangesPerSync = 200;

/** What the browser sends to `/api/saved`. */
export const syncRequestSchema = z.object({
  accountId: z.uuid().nullable(),
  changes: z.array(savedChangeSchema).max(maxChangesPerSync),
});

/** What `/api/saved` answers. */
export const syncAnswerSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    accountId: z.string(),
    entries: z.array(z.object({ item: savedItemSchema, savedAt: z.number() })),
    rejected: z.array(z.object({ kind: z.enum(["building", "home"]), id: z.string(), reason: z.string() })),
  }),
  z.object({ status: z.literal("signed-out") }),
  /** The device holds someone else's list. */
  z.object({ status: z.literal("other-account") }),
]);
