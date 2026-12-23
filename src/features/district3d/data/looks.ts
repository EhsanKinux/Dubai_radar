/**
 * What the buildings are made of, read by eye from the developer's artwork
 * (ADR-023). Illustrative: no facade is recorded anywhere. These are the
 * model's materials, not interface colours, so they live with the model
 * instead of in the design tokens.
 */
export interface Look {
  /** Stone or render: the frame around the facade, crowns and slabs. */
  wall: string;
  /** The wall between the windows, inside the frame. */
  inner: string;
  glass: string;
  roof: string;
  /** Metres from one window to the next, and from floor to floor. */
  bay: number;
  floor: number;
  /** How much of a bay and of a floor is window, 0 to 1. */
  window: [across: number, up: number];
  /** Metres of plain frame at the corners and along the top. */
  frame: [side: number, top: number];
  /** Share of windows lit at night. */
  lit: number;
  /** Upright ribs standing proud of the facade. */
  ribs?: { every: number; depth: number; width: number };
  /** Slabs all around at every floor. */
  balconies?: { depth: number; every: number };
}

const base = { bay: 3.4, floor: 3.5, lit: 0.34, roof: "#cfc9bd" } as const;

export const looks = {
  /** Address Grand: slim silver towers, ribbed from foot to crown. */
  silver: {
    ...base,
    wall: "#d3d9dc",
    inner: "#aab6bd",
    glass: "#5d7787",
    bay: 2.4,
    window: [0.74, 0.8],
    frame: [0, 5],
    ribs: { every: 3.6, depth: 0.7, width: 0.55 },
  },
  /** Creek Residences: green glass behind balconies, pale stone corners. */
  emerald: {
    ...base,
    wall: "#e2dfd4",
    inner: "#8ea79c",
    glass: "#2f6d62",
    window: [0.84, 0.72],
    frame: [3.2, 2],
    balconies: { depth: 1.3, every: 1 },
  },
  /** A white tower with narrow upright windows. */
  ivory: {
    ...base,
    wall: "#f3f0e8",
    inner: "#e6e1d5",
    glass: "#4a5f6d",
    window: [0.52, 0.74],
    frame: [2.4, 7],
    ribs: { every: 6.8, depth: 0.6, width: 0.9 },
  },
  /** White portal around a dark bronze face. */
  portal: {
    ...base,
    wall: "#f1ede4",
    inner: "#6d4a37",
    glass: "#33414a",
    window: [0.6, 0.66],
    frame: [4.6, 11],
    balconies: { depth: 0.9, every: 1 },
  },
  /** Bronze and sand, golden at sunset. */
  bronze: {
    ...base,
    wall: "#c9a884",
    inner: "#8d6547",
    glass: "#3b4a54",
    window: [0.58, 0.7],
    frame: [2.2, 8],
    ribs: { every: 6.8, depth: 0.7, width: 1.1 },
  },
  /** Cream stone with even windows. */
  sand: {
    ...base,
    wall: "#e4d8c3",
    inner: "#d5c6ab",
    glass: "#51636e",
    window: [0.54, 0.62],
    frame: [2.6, 6],
  },
  /** Blue-grey, the quiet towers of the skyline. */
  slate: {
    ...base,
    wall: "#a7b0b6",
    inner: "#808c95",
    glass: "#425765",
    window: [0.66, 0.7],
    frame: [1.6, 5],
  },
  /** Creek Beach, white blocks. */
  beachWhite: {
    ...base,
    wall: "#f4f0e7",
    inner: "#ece6d9",
    glass: "#4b5a62",
    roof: "#ddd5c6",
    bay: 3.8,
    window: [0.5, 0.6],
    frame: [1.4, 1.2],
    lit: 0.45,
  },
  /** Creek Beach, cream blocks. */
  beachCream: {
    ...base,
    wall: "#e6d6bb",
    inner: "#d9c5a4",
    glass: "#4d5556",
    roof: "#d3c6b0",
    bay: 3.8,
    window: [0.54, 0.6],
    frame: [1.4, 1.2],
    lit: 0.45,
  },
  /** Creek Beach, timber-brown blocks with deep balconies. */
  beachBrown: {
    ...base,
    wall: "#cdb598",
    inner: "#7c6350",
    glass: "#3c4649",
    roof: "#b99f85",
    bay: 4.2,
    window: [0.66, 0.66],
    frame: [1.8, 2.4],
    lit: 0.45,
    balconies: { depth: 1.2, every: 1 },
  },
  /** The arcaded stone foot of a block or a hotel. */
  arcade: {
    ...base,
    wall: "#dfcfb3",
    inner: "#d6c4a5",
    glass: "#5a5348",
    bay: 5.2,
    floor: 4.6,
    window: [0.6, 0.74],
    frame: [1.2, 1],
    lit: 0.8,
  },
  /** Vida Creek Beach: a classic white tower with tall windows. */
  classic: {
    ...base,
    wall: "#fbf8f1",
    inner: "#f3efe5",
    glass: "#59686f",
    roof: "#efeae0",
    bay: 3.6,
    window: [0.44, 0.68],
    frame: [3, 3.4],
    ribs: { every: 7.2, depth: 0.5, width: 1 },
    lit: 0.5,
  },
  /** The hotels by the marina: white terraces and deep windows. */
  resort: {
    ...base,
    wall: "#f3eee3",
    inner: "#e9e1d2",
    glass: "#4a4c4a",
    bay: 4.4,
    floor: 3.9,
    window: [0.56, 0.66],
    frame: [1.6, 1.4],
    lit: 0.6,
  },
  /** A podium: shops, parking and gardens on top. */
  podium: {
    ...base,
    wall: "#e3ddd0",
    inner: "#cfc7b7",
    glass: "#55605f",
    roof: "#c9cbb4",
    bay: 5,
    floor: 4.8,
    window: [0.7, 0.62],
    frame: [0.8, 1.4],
    lit: 0.7,
  },
  /** The rest of the city, far off and plain. */
  plain: {
    ...base,
    wall: "#e2ddd2",
    inner: "#d8d2c5",
    glass: "#8b979c",
    window: [0.4, 0.45],
    frame: [1, 1],
    lit: 0.25,
  },
} as const satisfies Record<string, Look>;

export type LookName = keyof typeof looks;
export const lookNames = Object.keys(looks) as LookName[];
export const lookOf = (name: LookName): Look => looks[name];

/** Solid pieces without windows. */
export const solids = {
  dark: "#3a3b3c",
  roofBrown: "#7a5140",
  white: "#f8f6f0",
  deck: "#94705a",
  concrete: "#cfcac0",
  asphalt: "#6a6c70",
  steel: "#e9eef0",
} as const;

/** Ground, planting and boats. */
export const land = {
  ground: "#d9cbb0",
  paving: "#e7dcc7",
  park: "#8c9a62",
  sand: "#f3e4c2",
  shallows: "#c4ecdf",
  lagoonEdge: "#74dbe0",
  lagoon: "#2fbcd6",
  pool: "#38bfe0",
  road: "#74777c",
  palm: "#5a7140",
  trunk: "#97785a",
  tree: "#4b6638",
  mangrove: "#42573a",
  hull: "#fbfbf9",
  cabin: "#46545e",
} as const;
