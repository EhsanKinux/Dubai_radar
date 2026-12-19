import { Skyline } from "@/components/brand/skyline";

import { SceneChip } from "./scene-chip";

/** Home scale: standing inside an apartment, looking out at the skyline. */
export function ViewScene({ chip }: { chip: string }) {
  return (
    <div className="relative flex size-full flex-col bg-raised">
      {/* The window: wall on three sides, floor below. */}
      <div className="relative mx-6 mt-6 flex-1 overflow-hidden rounded-t-xl border-2 border-b-0 border-input bg-card">
        {/* Dusk sky with a low sun. */}
        <div className="absolute inset-0 bg-linear-to-t from-primary/30 via-primary/5 to-transparent" />
        <div className="absolute start-[62%] bottom-[34%] size-12 rounded-full bg-primary/50 blur-[1px]" />
        <Skyline className="absolute inset-x-0 bottom-0 text-foreground/75" />

        {/* Mullions. */}
        <div className="absolute inset-y-0 start-1/3 w-0.5 bg-input" />
        <div className="absolute inset-y-0 start-2/3 w-0.5 bg-input" />
      </div>
      {/* Sill and floor. */}
      <div className="mx-4 h-1.5 rounded-full bg-input" />
      <div className="h-9" />

      <SceneChip className="start-4 bottom-3">{chip}</SceneChip>
    </div>
  );
}
