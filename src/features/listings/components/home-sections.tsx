import Link from "next/link";

import { SectionHeader } from "@/components/layout/screen";
import { Rail, RailItem } from "@/components/ui/rail";
import { messages } from "@/i18n";

import { searchHref } from "../lib/search-params";
import { listingsService } from "../services";
import type { ListingPurpose } from "../types";
import { AreaCard } from "./area-card";
import { ProjectCard } from "./project-card";
import { PropertyCard } from "./property-card";

const copy = messages.home;

/** Featured homes for sale or to rent, with a way through to all of them. */
export async function FeaturedSection({ purpose }: { purpose: ListingPurpose }) {
  const titleId = `home-featured-${purpose}`;
  const properties = await listingsService.getFeatured(purpose);

  return (
    <section aria-labelledby={titleId} className="grid gap-4">
      <SectionHeader id={titleId} title={copy.featured[purpose]}>
        <Link
          href={searchHref({ purpose })}
          className="-my-2 inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.seeAll}
        </Link>
      </SectionHeader>
      <Rail className="lg:grid-cols-3 xl:grid-cols-4">
        {properties.map((property, index) => (
          <RailItem key={property.id} className="w-[17.5rem]">
            <PropertyCard
              property={property}
              sizes="(min-width: 1280px) 260px, (min-width: 1024px) 30vw, 280px"
              // The first photos of the default (buy) rail are above the fold.
              preload={purpose === "buy" && index < 2}
            />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}

export async function AreasSection() {
  const titleId = "home-areas";
  const areas = await listingsService.getAreas();

  return (
    <section aria-labelledby={titleId} className="grid gap-4">
      <SectionHeader id={titleId} title={copy.areasTitle} />
      <Rail className="gap-3 lg:grid-cols-6 lg:gap-4">
        {areas.map((area) => (
          <RailItem key={area.id} className="w-[10.5rem]">
            <AreaCard area={area} />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}

export async function ProjectsSection() {
  const titleId = "home-projects";
  const projects = await listingsService.getProjects();

  return (
    <section aria-labelledby={titleId} className="grid gap-4">
      <SectionHeader id={titleId} title={copy.projectsTitle} description={copy.projectsBody} />
      <Rail className="lg:grid-cols-3">
        {projects.map((project) => (
          <RailItem key={project.id} className="w-[18.75rem]">
            <ProjectCard project={project} />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}
