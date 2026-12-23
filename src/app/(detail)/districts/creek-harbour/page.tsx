import type { Metadata } from "next";
import { Suspense } from "react";

import { district } from "@/entities/catalogue/lib/district";
import { toMapBuildings } from "@/entities/catalogue/lib/map-buildings";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { getSessionToken } from "@/entities/session/server/session";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { DistrictViewer } from "@/features/district3d/components/district-viewer";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { PageEdge } from "@/shared/layout/page-edge";

const copy = messages.district3d;

export const metadata: Metadata = { title: copy.metaTitle };

type Props = { searchParams: Promise<{ building?: string | string[] }> };

/**
 * Creek Harbour in 3D (ADR-023): the island and Creek Beach as in the master
 * plan, with what is known about them. Members only, like the building pages.
 * The interface is always light, as on the map (ADR-013).
 */
export default function CreekHarbourPage(props: Props) {
  return (
    <main data-theme="light" data-lg-theme="light" className="h-dvh bg-background text-foreground">
      <PageEdge tone="light" />
      <Suspense fallback={null}>
        <AuthGate returnTo={routes.creekHarbour()} />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: Props) {
  const [{ building }, token] = await Promise.all([searchParams, getSessionToken()]);
  // The gate above sends visitors without a session to sign-up.
  if (!token) return <Loading />;
  const [areas, features] = await Promise.all([catalogue.getAreas(), catalogue.getMapBuildings(district.box.join(","))]);
  const officialAreas = district.areaIds.flatMap((id) => {
    const area = areas.find((item) => item.id === id);
    return area ? [{ id: area.id, name: area.name, market: area.market }] : [];
  });
  return (
    <DistrictViewer
      buildings={toMapBuildings(features)}
      areas={officialAreas}
      initialBuildingId={typeof building === "string" ? building : undefined}
    />
  );
}

function Loading() {
  return (
    <div role="status" className="grid h-dvh place-items-center bg-[var(--model-haze)] text-sm text-muted-foreground">
      <span className="animate-pulse">{copy.loading}</span>
    </div>
  );
}
