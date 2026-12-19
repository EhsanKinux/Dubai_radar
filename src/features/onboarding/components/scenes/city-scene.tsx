import { SceneChip } from "./scene-chip";

/** Listing clusters, as [x, y, radius]. The first is the one in focus. */
const clusters = [
  [98, 190, 6],
  [150, 122, 4.5],
  [196, 152, 5.5],
  [232, 84, 4],
  [262, 196, 4.5],
  [176, 236, 4],
  [284, 128, 3.5],
  [214, 34, 3.5],
] as const;

/** City scale: the coast, the main roads, and where the homes are. */
export function CityScene({ chip }: { chip: string }) {
  const [focus, ...others] = clusters;

  return (
    <div className="relative size-full">
      <svg
        viewBox="0 0 320 280"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
        className="size-full"
      >
        {/* The Gulf, north-west of the coast. */}
        <path
          d="M0 0h152c-12 38 12 66-12 104S78 160 60 204 22 256 0 268z"
          className="fill-raised"
        />
        <path
          d="M152 0c-12 38 12 66-12 104S78 160 60 204 22 256 0 268"
          className="stroke-input"
          strokeWidth="1.5"
        />
        {/* An offshore island, for scale. */}
        <path
          d="M52 96c10-8 26-6 30 4s-6 22-18 22-22-18-12-26z"
          className="fill-card stroke-input"
          strokeWidth="1.5"
        />

        {/* The arterial road that follows the coast, then the cross streets. */}
        <path
          d="M198 0c-10 52-22 98-60 142S86 232 62 280"
          className="stroke-border"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <g className="stroke-border" strokeWidth="2.5" strokeLinecap="round">
          <path d="M320 56L160 112" />
          <path d="M320 150L124 176" />
          <path d="M320 232L92 228" />
          <path d="M250 0l22 280" />
          <path d="M300 0l-4 120" />
          <path d="M206 124l14 156" />
        </g>

        {others.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className="fill-primary" fillOpacity="0.55" />
        ))}

        {/* The neighbourhood in focus. */}
        <circle cx={focus[0]} cy={focus[1]} r="40" className="stroke-primary" strokeOpacity="0.25" />
        <circle cx={focus[0]} cy={focus[1]} r="24" className="stroke-primary" strokeOpacity="0.5" />
        <circle
          cx={focus[0]}
          cy={focus[1]}
          r="24"
          className="fill-primary"
          fillOpacity="0.1"
        />
        <circle cx={focus[0]} cy={focus[1]} r={focus[2]} className="fill-primary" />
      </svg>

      <SceneChip className="start-4 bottom-4">{chip}</SceneChip>
    </div>
  );
}
