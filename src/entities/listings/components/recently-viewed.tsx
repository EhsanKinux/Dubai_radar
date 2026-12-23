"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId } from "react";

import { messages } from "@/shared/i18n";
import { SectionHeader } from "@/shared/layout/screen";
import { Rail, RailItem } from "@/shared/ui/rail";

import { libraryKeys, useViewedProperties } from "../hooks/use-device-library";
import { recordViewed } from "../lib/device-library";
import type { Property } from "../types";
import { PropertyCard } from "./property-card";

/**
 * Homes opened on this device, most recent first. Renders nothing until
 * there is at least one, so a first visit has no empty section.
 */
export function RecentlyViewed() {
  const titleId = useId();
  const { data: viewed = [] } = useViewedProperties();

  if (viewed.length === 0) return null;

  return (
    <section aria-labelledby={titleId} className="grid grid-cols-1 gap-4">
      <SectionHeader id={titleId} title={messages.home.recentTitle} />
      <Rail className="lg:grid-cols-3 xl:grid-cols-4">
        {viewed.map((property) => (
          <RailItem key={property.id} className="w-[17.5rem]">
            <PropertyCard
              property={property}
              sizes="(min-width: 1280px) 260px, (min-width: 1024px) 30vw, 280px"
            />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}

/** Mounted on a home's page: remembers it for the row above. Renders nothing. */
export function RecordView({ property }: { property: Property }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    recordViewed(property)
      .then(() => queryClient.invalidateQueries({ queryKey: libraryKeys.viewed }))
      .catch(() => {
        // IndexedDB is unavailable (private window); the row just stays empty.
      });
  }, [property, queryClient]);

  return null;
}
