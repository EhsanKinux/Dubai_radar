import type { Metadata } from "next";
import { Suspense } from "react";

import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { MapExplorer } from "@/features/map/components/map-explorer";
import { MapLoading } from "@/features/map/components/map-loading";
import { toMapAreas } from "@/features/map/lib/map-areas";
import { messages } from "@/shared/i18n";
import { PageEdge } from "@/shared/layout/page-edge";

export const metadata: Metadata = { title: messages.map.metaTitle };

/**
 * The Map tab: full screen, under the tab bar. The communities to go to and
 * what there is to show stream in behind the Suspense boundary; everything the
 * map draws comes as vector tiles, for the part on screen (ADR-025).
 */
export default function MapPage() {
  return (
    <div data-theme="light" data-lg-theme="light" className="relative h-dvh overflow-hidden bg-background">
      <h1 className="sr-only">{messages.map.metaTitle}</h1>
      <PageEdge tone="light" />
      <Suspense fallback={<MapLoading />}>
        <MapData />
      </Suspense>
    </div>
  );
}

async function MapData() {
  const [areas, summary] = await Promise.all([catalogue.getAreas(), catalogue.getMapSummary()]);
  return <MapExplorer areas={toMapAreas(areas)} summary={summary} />;
}
