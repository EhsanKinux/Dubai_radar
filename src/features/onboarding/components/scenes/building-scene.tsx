import { SceneChip } from "./scene-chip";

/* Isometric tower: each floor is a slab with a top, a left and a right face. */
const FLOORS = 10;
const SELECTED_FLOOR = 6;
const CENTER_X = 150;
const BASE_Y = 236;
const HALF_WIDTH = 62;
const HALF_DEPTH = 31;
const THICKNESS = 12;
const GAP = 4;
/** The selected floor slides out along the right-hand axis. */
const SLIDE = { x: 44, y: 22 };

const points = (...pairs: [number, number][]) => pairs.map((pair) => pair.join(",")).join(" ");

function slabFaces(floor: number) {
  const selected = floor === SELECTED_FLOOR;
  const x = CENTER_X + (selected ? SLIDE.x : 0);
  const y = BASE_Y - floor * (THICKNESS + GAP) - THICKNESS + (selected ? SLIDE.y : 0);

  return {
    selected,
    center: { x, y },
    top: points([x, y - HALF_DEPTH], [x + HALF_WIDTH, y], [x, y + HALF_DEPTH], [x - HALF_WIDTH, y]),
    left: points(
      [x - HALF_WIDTH, y],
      [x, y + HALF_DEPTH],
      [x, y + HALF_DEPTH + THICKNESS],
      [x - HALF_WIDTH, y + THICKNESS],
    ),
    right: points(
      [x + HALF_WIDTH, y],
      [x, y + HALF_DEPTH],
      [x, y + HALF_DEPTH + THICKNESS],
      [x + HALF_WIDTH, y + THICKNESS],
    ),
  };
}

const slabs = Array.from({ length: FLOORS }, (_, floor) => slabFaces(floor));

/** Available homes on the selected floor, as offsets from its centre. */
const availableUnits = [
  [-30, 0],
  [-4, -13],
  [22, 0],
  [-4, 13],
] as const;

/** Building scale: one floor pulled out of the tower, with what's free on it. */
export function BuildingScene({ chip }: { chip: string }) {
  return (
    <div className="relative size-full">
      <svg viewBox="0 0 320 280" fill="none" aria-hidden="true" className="size-full">
        {/* Ground shadow. */}
        <ellipse cx={CENTER_X} cy={BASE_Y + 24} rx="96" ry="20" className="fill-raised" />

        {/* Painted bottom to top so upper floors overlap lower ones. */}
        {slabs.map((slab, floor) =>
          slab.selected ? (
            <g key={floor} strokeLinejoin="round" className="stroke-primary">
              <polygon points={slab.left} className="fill-primary" fillOpacity="0.55" />
              <polygon points={slab.right} className="fill-primary" fillOpacity="0.35" />
              <polygon points={slab.top} className="fill-primary" fillOpacity="0.92" />
              {availableUnits.map(([dx, dy]) => (
                <circle
                  key={`${dx}-${dy}`}
                  cx={slab.center.x + dx}
                  cy={slab.center.y + dy}
                  r="4"
                  stroke="none"
                  className="fill-primary-foreground"
                />
              ))}
            </g>
          ) : (
            <g key={floor} strokeLinejoin="round" className="stroke-input">
              <polygon points={slab.left} className="fill-raised" />
              <polygon points={slab.right} className="fill-card" />
              <polygon points={slab.top} className="fill-raised" />
            </g>
          ),
        )}
      </svg>

      <SceneChip className="end-4 top-4">{chip}</SceneChip>
    </div>
  );
}
