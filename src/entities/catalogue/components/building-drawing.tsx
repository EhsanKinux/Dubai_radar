import type { ModelShape } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { drawBuilding } from "../lib/building-drawing";
import "./building-drawing.css";

/**
 * A building as a small architect's model: its real shape, with its height
 * marked beside it (ADR-035). One without a known height is its plan on the
 * ground. Draws nothing without shapes. Decorative: say the height in words
 * where it matters.
 */
export function BuildingDrawing({
  shapes,
  floors,
  small = false,
  className,
}: {
  shapes: ModelShape[] | undefined;
  floors?: number | null;
  /** For a row in a list: no height mark, fewer lines. */
  small?: boolean;
  className?: string;
}) {
  const drawing = shapes
    ? drawBuilding(shapes, small ? { floors, width: 64, height: 72, mark: false } : { floors })
    : null;
  if (!drawing) return null;
  const { width, height, paths, rings, mark } = drawing;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className={cn("drawing", className)}>
      {rings.map((ring) => (
        <ellipse key={ring.rx} className="drawing-ring" {...ring} />
      ))}
      {paths.map(({ tone, d }, index) => (
        <path key={index} className={`drawing-${tone}`} d={d} />
      ))}
      {mark ? (
        <g className="drawing-mark">
          <path d={`M${mark.x - 3} ${mark.top}h6m-3 0V${mark.ground}m-3 0h6`} />
          <text x={mark.x - 6} y={mark.top + 8} textAnchor="end">
            {messages.catalogue.height(mark.metres)}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
