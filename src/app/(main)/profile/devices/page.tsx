import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { DeviceList } from "@/features/account/components/device-list";
import { getAccountSecurity } from "@/features/account/server/account";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { ParentLink } from "@/shared/layout/parent-link";
import { Screen, ScreenHeader } from "@/shared/layout/screen";

const copy = messages.profile.devices;

export const metadata: Metadata = { title: copy.metaTitle };

/** Where the person is signed in (members only). */
export default function DevicesPage() {
  return (
    <Screen className="max-w-2xl">
      <Suspense fallback={null}>
        <AuthGate returnTo={routes.profileDevices} />
      </Suspense>
      <ParentLink
        href={routes.profile}
        className="-ms-2 mt-2 inline-flex min-h-12 items-center gap-1 px-2 font-semibold text-primary"
      >
        <ChevronLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
        {copy.back}
      </ParentLink>
      <ScreenHeader title={copy.title} />
      <main className="grid grid-cols-1 gap-4 pt-3">
        <p className="text-pretty text-muted-foreground">{copy.intro}</p>
        <Suspense fallback={<div aria-hidden="true" className="h-60 animate-pulse rounded-2xl bg-card" />}>
          <Devices />
        </Suspense>
      </main>
    </Screen>
  );
}

async function Devices() {
  const security = await getAccountSecurity();
  return security ? <DeviceList sessions={security.sessions} /> : null;
}
