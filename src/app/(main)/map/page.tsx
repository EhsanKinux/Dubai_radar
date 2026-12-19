import type { Metadata } from "next";
import { Suspense } from "react";

import { listingsService } from "@/features/listings/services";
import { MapExplorer } from "@/features/map/components/map-explorer";
import { MapLoading } from "@/features/map/components/map-loading";
import { placesService } from "@/features/map/services";
import { messages } from "@/i18n";

export const metadata: Metadata = { title: messages.map.metaTitle };

/**
 * The Map tab: full screen, under the tab bar. Reference data (areas,
 * buildings, places) is read here and is part of the static shell; homes
 * load per viewport on the client, and everything that depends on the URL
 * renders inside the Suspense boundary.
 */
export default async function MapPage() {
  const [areas, buildings, amenities] = await Promise.all([
    listingsService.getAreas(),
    listingsService.getBuildings(),
    placesService.getAmenities(),
  ]);

  return (
    <div data-theme="light" data-lg-theme="light" className="relative h-dvh overflow-hidden bg-background">
      <h1 className="sr-only">{messages.map.metaTitle}</h1>
      <Suspense fallback={<MapLoading />}>
        <MapExplorer areas={areas} buildings={buildings} amenities={amenities} />
      </Suspense>
    </div>
  );
}
