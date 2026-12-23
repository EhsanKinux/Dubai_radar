import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthGate } from "@/features/auth/components/auth-gate";
import { Plans } from "@/features/billing/components/plans";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";

const copy = messages.plus;

export const metadata: Metadata = { title: copy.metaTitle };

/** The paid plan and the tour pack. Opens over the tabs, like a pushed screen. */
export default function PlusPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl px-safe pt-safe pb-safe">
      {/* Members only: anyone without a live session goes to sign-in and back. */}
      <Suspense fallback={null}>
        <AuthGate returnTo={routes.plus} />
      </Suspense>
      <header className="flex h-11 items-center">
        <BackButton fallbackHref={routes.profile} />
      </header>

      <main className="pt-6 pb-8">
        <p className="text-sm font-semibold text-primary">{copy.name}</p>
        <h1 className="mt-2 font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
          {copy.title}
        </h1>
        <p className="mt-3 max-w-lg text-pretty text-muted-foreground">{copy.subtitle}</p>

        <div className="mt-8">
          <Plans />
        </div>
      </main>
    </div>
  );
}
