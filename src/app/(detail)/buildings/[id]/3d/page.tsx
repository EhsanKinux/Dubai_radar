import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { RememberBuilding } from "@/entities/catalogue/components/remember-building";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { getSessionToken } from "@/entities/session/server/session";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { BuildingViewer } from "@/features/building3d/components/building-viewer";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";
import { PageEdge } from "@/shared/layout/page-edge";
import { Button } from "@/shared/ui/button";

const copy = messages.building3d;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ floor?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const token = await getSessionToken();
  const building = token ? await catalogue.getBuilding(id, token) : null;
  return building && building !== "signed-out" ? { title: copy.metaTitle(building.name) } : {};
}

/**
 * One building in 3D (ADR-022), with what is known about it. Members only,
 * like the building page. Always light, as the map is (ADR-013): it is a
 * model in daylight.
 */
export default function Building3dPage(props: Props) {
  return (
    <main data-theme="light" data-lg-theme="light" className="h-dvh bg-background text-foreground">
      <PageEdge tone="light" />
      <Suspense fallback={null}>
        <Gate params={props.params} />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}

async function Gate({ params }: Pick<Props, "params">) {
  const { id } = await params;
  return <AuthGate returnTo={routes.building3d(id)} />;
}

async function Content({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const token = await getSessionToken();
  // The gate above sends visitors without a session to sign-up.
  if (!token) return <Loading />;
  const [building, model] = await Promise.all([
    catalogue.getBuilding(id, token),
    catalogue.getBuildingModel(id, token),
  ]);
  if (building === "signed-out" || model === "signed-out") {
    redirect(`${routes.api.sessionEnded}?next=${encodeURIComponent(routes.building3d(id))}`);
  }
  if (!building) notFound();
  if (!model) return <NoModel id={id} name={building.name} />;

  const floor = typeof query.floor === "string" ? Number.parseInt(query.floor, 10) : Number.NaN;
  return (
    <>
      <BuildingViewer building={building} model={model} initialFloor={Number.isNaN(floor) ? undefined : floor} />
      <Suspense fallback={null}>
        <RememberBuilding building={building} />
      </Suspense>
    </>
  );
}

/** Nothing to draw: we do not know where the building stands. */
function NoModel({ id, name }: { id: string; name: string }) {
  return (
    <div className="mx-auto max-w-lg px-safe pt-safe">
      <BackButton fallbackHref={routes.building(id)} className="ms-0" />
      <p className="mt-6 text-muted-foreground">{name}</p>
      <h1 className="mt-1 font-display text-[2.5rem] leading-[1.05] text-balance">{copy.noModelTitle}</h1>
      <p className="mt-3 text-pretty text-muted-foreground">{copy.noModelBody}</p>
      <Button asChild className="mt-6">
        <Link href={routes.building(id)}>{copy.backToBuilding}</Link>
      </Button>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" className="grid h-dvh place-items-center bg-[var(--model-haze)] text-sm text-muted-foreground">
      <span className="animate-pulse">{copy.loading}</span>
    </div>
  );
}
