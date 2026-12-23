import type { LookName } from "./looks";

/**
 * What the founder's five pictures of Creek Harbour show and OpenStreetMap
 * does not have (ADR-023): how the towers look, Creek Beach, and the parts of
 * the master plan that are not built. Placed by eye, so everything here is
 * marked "approximate" or "planned" where people see it, and no height is
 * ever shown for it. Metres from the middle of the island: `[east, north]`.
 */
export type Point = [east: number, north: number];

/** How a tower ends: read from the pictures. */
export type Finish = "flat" | "steps" | "crown" | "tilt" | "cap" | "lantern" | "hip" | "terraces";

/** Recorded buildings (by OpenStreetMap way) and how the pictures show them. */
export const recordedLooks: Record<number, { look: LookName; finish: Finish }> = {
  // Address Grand Creek Harbour, towers 1 and 2.
  753684736: { look: "silver", finish: "tilt" },
  753684737: { look: "silver", finish: "tilt" },
  // The Grand.
  753684738: { look: "ivory", finish: "steps" },
  // Dubai Creek Residences, north and south.
  1490454298: { look: "emerald", finish: "cap" },
  1150038924: { look: "emerald", finish: "cap" },
  1490454299: { look: "emerald", finish: "cap" },
  1490454297: { look: "emerald", finish: "cap" },
  1490454296: { look: "emerald", finish: "cap" },
  1490454300: { look: "emerald", finish: "cap" },
  // Vida Creek Harbour.
  498085700: { look: "resort", finish: "terraces" },
  // Harbour Views.
  1490454284: { look: "sand", finish: "steps" },
  1490454285: { look: "sand", finish: "steps" },
  // Palace Residences.
  1357210847: { look: "portal", finish: "crown" },
  // Creekside 18, Creek Rise, Harbour Gate.
  1490454294: { look: "ivory", finish: "steps" },
  1490454295: { look: "ivory", finish: "steps" },
  1490454286: { look: "portal", finish: "crown" },
  1490454287: { look: "portal", finish: "crown" },
  1490454290: { look: "slate", finish: "crown" },
  1490454291: { look: "slate", finish: "crown" },
  // Towers without a recorded name.
  1126874641: { look: "portal", finish: "crown" },
  1135572310: { look: "slate", finish: "steps" },
  1133800700: { look: "ivory", finish: "steps" },
  1126874635: { look: "bronze", finish: "crown" },
  1490454292: { look: "sand", finish: "crown" },
  1126874634: { look: "bronze", finish: "crown" },
  1490454293: { look: "slate", finish: "crown" },
  1126854412: { look: "portal", finish: "crown" },
  1126837511: { look: "sand", finish: "crown" },
  1490454304: { look: "portal", finish: "crown" },
  1135572311: { look: "bronze", finish: "crown" },
  // Vida Residences Creek Beach.
  1064712004: { look: "classic", finish: "lantern" },
};

/** The channel north of the bridge and the bay to the south-west: water, but missing or cut off in the data. */
export const extraWater: Point[][] = [
  [[400, 128], [432, 200], [428, 262], [402, 330], [372, 380], [560, 352], [548, 300], [528, 220], [532, 130], [545, 62], [478, 84]],
  [[-1700, -180], [-1612, -186], [-1246, -812], [-1700, -1560]],
  [[-170, 1378], [330, 1378], [980, 2700], [420, 2900]],
];

/** The three swimming lagoons between Creek Beach and the canal. */
export const lagoons: Point[][] = [
  [[294, -297], [275, -309], [241, -344], [216, -387], [206, -430], [207, -450], [220, -454], [237, -431], [247, -393], [269, -356], [292, -330]],
  [[366, -200], [340, -187], [313, -208], [294, -246], [302, -262], [326, -238], [358, -232]],
  [[478, -18], [446, -66], [445, -84], [470, -72], [482, -40]],
];

/** Creek Beach stands on a grid turned this much from east, in degrees. */
export const BEACH_TURN = 27;

/** Middles of the Creek Beach blocks. A block is about 44 by 24 metres with a wing. */
export const beachBlocks: Point[] = [
  // South of the Vida tower.
  [294, -378], [285, -425], [340, -446], [381, -415], [433, -387], [260, -462], [222, -515], [294, -518],
  [393, -487], [446, -468], [347, -539], [415, -533], [300, -586], [387, -583], [341, -622],
  // North of it, up to the bridge.
  [437, -210], [452, -260], [508, -195], [548, -285], [499, -313], [551, -366], [567, -211], [483, -139],
  [536, -102], [564, -148], [617, -120], [613, -176], [654, -102], [700, -145], [697, -92], [734, -124],
  [682, -207], [648, -229], [589, -260], [657, -254], [691, -282], [738, -263], [744, -201], [660, -316],
  [610, -338], [504, -52], [444, -125], [558, -58], [804, -139], [850, -165], [792, -186], [838, -212],
];

export interface PlannedTower {
  at: Point;
  size: [wide: number, deep: number];
  /** Drawn metres; never shown as a fact. */
  height: number;
  look: LookName;
  finish: Finish;
  turn?: number;
}

/** The towers standing behind Creek Beach in the pictures, and those along the island's east side. */
export const plannedTowers: PlannedTower[] = [
  { at: [585, -752], size: [40, 34], height: 246, look: "ivory", finish: "steps" },
  { at: [652, -650], size: [36, 32], height: 218, look: "ivory", finish: "crown" },
  { at: [726, -720], size: [46, 26], height: 188, look: "portal", finish: "crown" },
  { at: [738, -560], size: [40, 26], height: 162, look: "portal", finish: "crown" },
  { at: [905, -640], size: [38, 34], height: 232, look: "bronze", finish: "steps" },
  { at: [828, -508], size: [34, 32], height: 174, look: "bronze", finish: "crown" },
  { at: [880, -420], size: [34, 32], height: 208, look: "bronze", finish: "steps" },
  { at: [960, -470], size: [34, 30], height: 186, look: "sand", finish: "crown" },
  { at: [930, -318], size: [34, 34], height: 202, look: "slate", finish: "crown" },
  { at: [1010, -372], size: [30, 30], height: 158, look: "sand", finish: "steps" },
  { at: [1035, -232], size: [36, 26], height: 152, look: "slate", finish: "flat" },
  { at: [1090, -160], size: [34, 28], height: 166, look: "slate", finish: "crown" },
  { at: [985, -200], size: [28, 28], height: 128, look: "ivory", finish: "crown" },
  // The island's east side.
  { at: [342, 316], size: [40, 24], height: 142, look: "portal", finish: "crown", turn: -58 },
  { at: [378, 240], size: [40, 24], height: 152, look: "slate", finish: "steps", turn: -72 },
  { at: [372, 158], size: [42, 26], height: 184, look: "portal", finish: "crown", turn: -84 },
  { at: [286, 386], size: [34, 24], height: 118, look: "bronze", finish: "crown", turn: -40 },
  // Across the channel.
  { at: [610, 268], size: [38, 28], height: 148, look: "sand", finish: "crown", turn: -14 },
  { at: [606, 172], size: [38, 28], height: 172, look: "slate", finish: "steps", turn: -14 },
  { at: [700, 244], size: [38, 28], height: 158, look: "ivory", finish: "crown", turn: -14 },
  { at: [694, 146], size: [38, 28], height: 190, look: "portal", finish: "crown", turn: -14 },
  { at: [606, 74], size: [38, 28], height: 134, look: "bronze", finish: "crown", turn: -14 },
  { at: [790, 214], size: [38, 28], height: 176, look: "sand", finish: "steps", turn: -14 },
  { at: [784, 112], size: [38, 28], height: 162, look: "slate", finish: "crown", turn: -14 },
  { at: [700, 48], size: [38, 28], height: 148, look: "ivory", finish: "steps", turn: -14 },
];

/** The hotel on the western spit: wings around a garden open to the water. */
export const marinaHotel = {
  middle: [-398, -284] as Point,
  radius: 88,
  /** Direction of each wing from the middle, degrees anticlockwise from east. */
  wings: [98, 60, 22, -16, -54],
  size: [46, 18] as [number, number],
  height: 23,
  pool: [[-424, -262], [-404, -256], [-398, -276], [-408, -304], [-428, -308], [-432, -286]] as Point[],
};

/** The Creek Tower, on its recorded building site. Its final design and height are not decided. */
export const creekTower = { at: [1002, -912] as Point, height: 860, anchors: 172, plaza: 236 };

/** The long bridge north of the island in two of the pictures. */
export const northBridge: Point[] = [[-900, 1290], [-420, 1010], [60, 800], [520, 640], [900, 520], [1110, 420]];

/** The footbridge to Creek Beach: recorded as a line; its deck and red-brown lattice are from the pictures. */
export const footbridge: Point[] = [[250, -88], [427, -284]];

/** Berths along the marina's finger piers: x of each pier, and how far the boats run either way. */
export const marina = {
  fingers: [-354, -290, -250],
  rows: [[-6, 38], [-54, -128]] as [number, number][],
};
