import { pointInRing, type LngLat } from "@/lib/geo";

import type { Area, BuildingSeed, ListingPurpose, Photo, Property, PropertyType } from "../types";

/**
 * Generates a few hundred more sample homes around the hand-written ones, so
 * the map has enough points to cluster and to draw a heatmap from. The output
 * is deterministic (seeded), so ids, prices and positions are the same on
 * every server and every build.
 *
 * Everything here is invented and labelled as sample in the UI.
 */

/** mulberry32: small, fast, good enough for sample data. */
function createRandom(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    between: (min: number, max: number) => min + next() * (max - min),
    integer: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
  };
}

type Random = ReturnType<typeof createRandom>;

function photo(id: string, alt: string): Photo {
  return { src: `https://images.unsplash.com/photo-${id}`, alt };
}

const interiorPhotos = [
  photo("1600607687939-ce8a6c25118c", "Living room with a timber feature wall"),
  photo("1560448204-e02f11c3d0e2", "Open-plan living room with a pale sofa"),
  photo("1502672260266-1c1ef2d93688", "Living room with plants and a desk by the window"),
  photo("1522708323590-d24dbb6b0267", "Sunlit living room with a dining table"),
  photo("1493809842364-78817add7ffb", "Compact living room with a blue sofa"),
  photo("1560185127-6ed189bf02f4", "Living room with a grey sofa and a rug"),
  photo("1600210492486-724fe5c67fb0", "Living room with leather chairs and framed prints"),
  photo("1505691938895-1758d7feb511", "Bright living room in white and blue"),
  photo("1484154218962-a197022b5858", "White kitchen with a breakfast bar"),
  photo("1616486338812-3dadae4b4ace", "Pale, minimal living room with a round table"),
];

const villaPhotos = [
  photo("1600585154340-be6161a56a0c", "Modern house lit up at dusk"),
  photo("1600596542815-ffad4c1539a9", "White villa beside a pool"),
  photo("1564013799919-ab600027ffc6", "White villa with a pool and a palm tree"),
  photo("1613490493576-7fde63acd811", "Two-storey villa beside a long pool"),
  photo("1512917774080-9991f1c4c750", "A villa with a pool and a garden"),
  photo("1580587771525-78b9dba3b914", "A modern villa with a pool"),
  photo("1613977257363-707ba9348227", "White villa behind a pool and a lawn"),
  photo("1600047509807-ba8f99d2cdde", "A modern house with a lawn"),
  photo("1583608205776-bfd35f0d9f83", "A house among palm trees"),
];

const townhousePhotos = [
  photo("1567496898669-ee935f5f647a", "A row of three-storey townhouses"),
  photo("1600566753190-17f0baa2a6c3", "House with a timber facade"),
  photo("1600573472592-401b489a3cdc", "House with a timber facade and a garden"),
];

const agencies = [
  "Harbour & Stone Realty",
  "Crescent Private Office",
  "Greenline Homes",
  "Tideway Lettings",
  "Meridian Homes",
];

/** Asking price per square foot in AED: to buy, and yearly rent. */
const marketRates: Record<string, { buy: number; rent: number; views: string[] }> = {
  "dubai-marina": { buy: 1750, rent: 110, views: ["Marina", "Sea", "Palm Jumeirah", "City skyline"] },
  "downtown-dubai": { buy: 2650, rent: 150, views: ["Burj Khalifa", "Dubai Fountain", "City skyline"] },
  "business-bay": { buy: 1850, rent: 105, views: ["Dubai Canal", "Burj Khalifa", "City skyline"] },
  "palm-jumeirah": { buy: 3400, rent: 180, views: ["Open sea", "Atlantis", "Marina"] },
  jumeirah: { buy: 2300, rent: 130, views: ["Garden", "Burj Al Arab", "Sea"] },
  "dubai-hills-estate": { buy: 1950, rent: 100, views: ["Golf course", "Park", "Burj Khalifa"] },
};

/** How many homes to generate per area, by kind. */
const plan: Record<string, { apartments: number; villas: number; townhouses: number }> = {
  "dubai-marina": { apartments: 120, villas: 0, townhouses: 0 },
  "downtown-dubai": { apartments: 100, villas: 0, townhouses: 0 },
  "business-bay": { apartments: 95, villas: 0, townhouses: 0 },
  "palm-jumeirah": { apartments: 50, villas: 35, townhouses: 0 },
  jumeirah: { apartments: 0, villas: 45, townhouses: 10 },
  "dubai-hills-estate": { apartments: 35, villas: 30, townhouses: 30 },
};

/**
 * Where houses go, as [lng, lat, spread in degrees]. Houses are scattered
 * around these rather than anywhere in the area, which would put some of
 * them in the sea (the Palm is mostly water).
 */
const houseAnchors: Record<string, [number, number, number][]> = {
  "palm-jumeirah": [
    [55.13, 25.1185, 0.0015],
    [55.146, 25.1185, 0.0015],
    [55.1295, 25.1225, 0.0015],
    [55.1465, 25.1225, 0.0015],
    [55.13, 25.1265, 0.0015],
    [55.146, 25.1265, 0.0015],
  ],
  jumeirah: [
    [55.238, 25.212, 0.003],
    [55.245, 25.218, 0.003],
    [55.252, 25.225, 0.003],
    [55.233, 25.206, 0.003],
  ],
  "dubai-hills-estate": [
    [55.24, 25.105, 0.003],
    [55.255, 25.108, 0.003],
    [55.235, 25.118, 0.003],
    [55.26, 25.118, 0.003],
  ],
};

const numberWords = ["Studio", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

const apartmentLines = [
  "Floor-to-ceiling windows and a balcony off the living room.",
  "Recently renovated, with a fitted kitchen and built-in wardrobes.",
  "A quiet unit away from the lifts, with covered parking.",
  "Bright and well kept, a short walk from the metro.",
  "Open-plan living with a separate laundry and a study nook.",
];

const houseLines = [
  "A private garden and pool, with a maid's room and covered parking.",
  "Upgraded throughout, with a landscaped garden and an outdoor kitchen.",
  "A corner plot on a quiet street, close to the community park.",
  "Family layout with a ground-floor guest suite and a large terrace.",
];

function title(bedrooms: number, type: PropertyType, place: string): string {
  if (bedrooms === 0) return `Studio in ${place}`;
  return `${numberWords[bedrooms]}-bedroom ${type} in ${place}`;
}

/** A point near one of the anchors that falls inside the area's outline. */
function housePosition(random: Random, area: Area): LngLat {
  const anchors = houseAnchors[area.id] ?? [[...area.center, 0.003]];
  for (let attempt = 0; attempt < 20; attempt++) {
    const [lng, lat, spread] = random.pick(anchors);
    const candidate: LngLat = [
      Number((lng + random.between(-spread, spread)).toFixed(5)),
      Number((lat + random.between(-spread / 2, spread / 2)).toFixed(5)),
    ];
    if (pointInRing(candidate, area.boundary)) return candidate;
  }
  return area.center;
}

function apartmentSize(random: Random, bedrooms: number): number {
  const ranges: [number, number][] = [
    [420, 540],
    [700, 980],
    [1080, 1550],
    [1600, 2350],
    [2500, 3600],
  ];
  const [min, max] = ranges[Math.min(bedrooms, ranges.length - 1)];
  return Math.round(random.between(min, max) / 10) * 10;
}

function houseSize(random: Random, type: PropertyType, bedrooms: number): number {
  const base = type === "townhouse" ? 650 : 1150;
  return Math.round((bedrooms * base * random.between(0.9, 1.35)) / 10) * 10;
}

function priceFor(random: Random, sizeSqft: number, rate: number, purpose: ListingPurpose) {
  const raw = sizeSqft * rate * random.between(0.82, 1.22);
  // Asking prices are round numbers: to the nearest 10,000 to buy, 1,000 to rent.
  const step = purpose === "buy" ? 10_000 : 1_000;
  return Math.round(raw / step) * step;
}

export function generateSampleListings(areas: Area[], buildings: BuildingSeed[]): Property[] {
  const random = createRandom(20261113);
  const properties: Property[] = [];

  for (const area of areas) {
    const counts = plan[area.id];
    const rates = marketRates[area.id];
    if (!counts || !rates) continue;
    const areaBuildings = buildings.filter((building) => building.areaId === area.id);

    for (let i = 0; i < counts.apartments && areaBuildings.length > 0; i++) {
      const building = random.pick(areaBuildings);
      const purpose: ListingPurpose = random.next() < 0.55 ? "buy" : "rent";
      const penthouse = random.next() < 0.06;
      const bedrooms = penthouse ? random.integer(3, 5) : random.pick([0, 1, 1, 2, 2, 2, 3, 3, 4]);
      const type: PropertyType = penthouse ? "penthouse" : "apartment";
      const sizeSqft = penthouse
        ? Math.round(random.between(3200, 6800) / 10) * 10
        : apartmentSize(random, bedrooms);
      const floor = penthouse
        ? building.floors - random.integer(0, 2)
        : random.integer(2, building.floors - 3);
      const rate = rates[purpose] * (penthouse ? 1.35 : 1);

      properties.push({
        id: `${building.id}-${i + 1}`,
        title: title(bedrooms, type, building.name),
        purpose,
        type,
        areaId: area.id,
        areaName: area.name,
        building: building.name,
        buildingId: building.id,
        location: building.location,
        price: priceFor(random, sizeSqft, rate, purpose),
        bedrooms,
        bathrooms: Math.max(1, bedrooms + (random.next() < 0.6 ? 1 : 0)),
        sizeSqft,
        floor,
        view: random.pick(rates.views),
        photo: random.pick(interiorPhotos),
        hasTour3d: random.next() < 0.3,
        featured: false,
        description: random.pick(apartmentLines),
        agency: random.pick(agencies),
      });
    }

    const houses: [PropertyType, number][] = [
      ["villa", counts.villas],
      ["townhouse", counts.townhouses],
    ];
    for (const [type, count] of houses) {
      for (let i = 0; i < count; i++) {
        const purpose: ListingPurpose = random.next() < 0.6 ? "buy" : "rent";
        const bedrooms = type === "villa" ? random.integer(3, 7) : random.integer(2, 4);
        const sizeSqft = houseSize(random, type, bedrooms);

        properties.push({
          id: `${area.id}-${type}-${i + 1}`,
          title: title(bedrooms, type, area.name),
          purpose,
          type,
          areaId: area.id,
          areaName: area.name,
          location: housePosition(random, area),
          price: priceFor(random, sizeSqft, rates[purpose] * 0.9, purpose),
          bedrooms,
          bathrooms: bedrooms + 1,
          sizeSqft,
          view: random.pick(rates.views),
          photo: random.pick(type === "villa" ? villaPhotos : townhousePhotos),
          hasTour3d: random.next() < 0.2,
          featured: false,
          description: random.pick(houseLines),
          agency: random.pick(agencies),
        });
      }
    }
  }

  return properties;
}

