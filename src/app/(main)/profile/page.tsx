import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Screen, ScreenHeader } from "@/components/layout/screen";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import {
  AccountPanel,
  AccountPanelSkeleton,
  SignOutPanel,
} from "@/features/auth/components/account-panel";
import { InstallCard } from "@/features/pwa/components/install-card";
import { messages } from "@/i18n";

const copy = messages.profile;

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * Profile. Static apart from the two parts that read the session cookie,
 * which stream in behind their own Suspense boundaries.
 */
export default function ProfilePage() {
  return (
    <Screen className="max-w-2xl">
      <ScreenHeader title={copy.title} />

      <main className="grid gap-4 pt-5">
        <Suspense fallback={<AccountPanelSkeleton />}>
          <AccountPanel />
        </Suspense>

        <section
          aria-labelledby="profile-plan-title"
          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4"
        >
          <div>
            <h2 id="profile-plan-title" className="text-sm text-muted-foreground">
              {copy.planTitle}
            </h2>
            <p className="font-semibold text-foreground">{copy.planFree}</p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href={routes.plus}>{messages.plus.seePlans}</Link>
          </Button>
        </section>

        <section aria-labelledby="profile-settings-title" className="mt-4">
          <h2
            id="profile-settings-title"
            className="font-display text-[1.75rem] leading-tight text-foreground"
          >
            {copy.settingsTitle}
          </h2>
          <ul className="mt-2 divide-y divide-border">
            <li className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className="font-semibold text-foreground">{copy.appearance}</span>
              <ThemeSwitch />
            </li>
            <li>
              <Link
                href={routes.welcome}
                className="flex min-h-16 items-center justify-between gap-4 py-2 font-semibold text-foreground transition-colors duration-200 hover:text-primary"
              >
                {copy.replayIntro}
                <ChevronRight
                  aria-hidden="true"
                  className="size-5 text-muted-foreground rtl:rotate-180"
                />
              </Link>
            </li>
          </ul>
        </section>

        <InstallCard />

        {/* Apart from the settings so it is not tapped by accident. */}
        <div className="mt-6">
          <Suspense fallback={null}>
            <SignOutPanel />
          </Suspense>
        </div>
      </main>
    </Screen>
  );
}
