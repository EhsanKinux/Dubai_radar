import { RadarEmblem } from "@/shared/brand/radar-emblem";
import { messages } from "@/shared/i18n";

/** Shown in the static shell until the map's client code is ready. */
export function MapLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-background">
      <div className="grid justify-items-center gap-4">
        <RadarEmblem className="size-28 opacity-80" />
        <p role="status" className="text-sm font-semibold text-muted-foreground">
          {messages.map.loading}
        </p>
      </div>
    </div>
  );
}
