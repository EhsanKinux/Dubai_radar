import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  AccountPanel,
  AccountPanelSkeleton,
  SignOutPanel,
} from "@/features/account/components/account-panel";
import {
  SecuritySection,
  SecuritySectionSkeleton,
} from "@/features/account/components/security-section";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { InstallRow } from "@/features/pwa/components/install-row";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Screen, ScreenHeader } from "@/shared/layout/screen";
import { Button } from "@/shared/ui/button";
import { ThemeSwitch } from "@/shared/ui/theme-switch";

const copy = messages.profile;

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * Profile (members only). Static apart from the parts that read the session
 * cookie, which stream in behind their own Suspense boundaries.
 */
export default function ProfilePage() {
  return (
    <Screen className="max-w-2xl">
      {/* Members only: anyone without a live session goes to sign-in and back. */}
      <Suspense fallback={null}>
        <AuthGate returnTo={routes.profile} />
      </Suspense>
      <ScreenHeader title={copy.title} />

      {/* One column that may be narrower than a long name or email in it. */}
      <main className="grid grid-cols-1 gap-4 pt-5">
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

        <Suspense fallback={<SecuritySectionSkeleton />}>
          <SecuritySection />
        </Suspense>

        <section aria-labelledby="profile-settings-title" className="mt-4">
          <h2
            id="profile-settings-title"
            className="font-display text-[1.75rem] leading-tight text-foreground"
          >
            {copy.settingsTitle}
          </h2>
          <ul className="mt-2 divide-y divide-border">
            <li className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
              <span className="font-semibold text-foreground">{copy.appearance}</span>
              <ThemeSwitch />
            </li>
            <InstallRow />
            <li>
              <Link
                href={routes.welcome}
                className="flex min-h-16 items-center justify-between gap-4 py-2 font-semibold text-foreground transition-colors duration-200 hover:text-primary active:text-primary"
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
