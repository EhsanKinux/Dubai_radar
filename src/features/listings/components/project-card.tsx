import { GlassPlate } from "@/components/ui/glass";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { formatPrice } from "../lib/format";
import type { Project } from "../types";
import { ListingPhoto } from "./listing-photo";

const copy = messages.listings;

/** An off-plan development. Not a link yet: project pages come later. */
export function ProjectCard({ project, className }: { project: Project; className?: string }) {
  return (
    <article className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>
      <div className="relative aspect-[16/10] bg-raised">
        <ListingPhoto photo={project.photo} sizes="(min-width: 1024px) 360px, 300px" />
        <div className="absolute start-3 bottom-3 isolate rounded-full px-2.5 py-1 text-xs font-semibold text-brand-ivory text-on-photo">
          <GlassPlate material="photo" />
          {copy.handover(project.handover)}
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-foreground">{project.name}</h3>
        <p className="text-sm text-muted-foreground">
          {project.developer}, {project.areaName}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">{project.unitMix}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {copy.from}{" "}
          <span className="font-display text-xl text-foreground">
            {formatPrice(project.startingPrice)}
          </span>
        </p>
      </div>
    </article>
  );
}
