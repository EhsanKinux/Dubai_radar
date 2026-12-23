import type { Ring } from "@/shared/lib/geo";

/**
 * Draws real outlines (a community or a building's footprint) fitted to the
 * box, north up. Longitude is scaled by cos(latitude) so shapes keep their
 * proportions. Draws nothing when there is no outline.
 */
export function OutlineSvg({ rings, label, className }: { rings: Ring[]; label?: string; className?: string }) {
  const points = rings.flat();
  if (points.length < 3) return null;

  const lats = points.map(([, lat]) => lat);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const kx = Math.cos((midLat * Math.PI) / 180);
  const xs = points.map(([lng]) => lng * kx);
  const minX = Math.min(...xs);
  const maxY = Math.max(...lats);
  const width = Math.max(...xs) - minX || 1e-6;
  const height = maxY - Math.min(...lats) || 1e-6;
  const size = Math.max(width, height);
  const pad = size * 0.06;

  const path = rings
    .map(
      (ring) =>
        `M${ring
          .map(([lng, lat]) => `${(lng * kx - minX + pad).toFixed(7)},${(maxY - lat + pad).toFixed(7)}`)
          .join("L")}Z`,
    )
    .join("");

  return (
    <svg
      viewBox={`0 0 ${width + pad * 2} ${height + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <path
        d={path}
        fill="currentColor"
        fillOpacity={0.18}
        stroke="currentColor"
        strokeWidth={size * 0.012}
        strokeLinejoin="round"
      />
    </svg>
  );
}
