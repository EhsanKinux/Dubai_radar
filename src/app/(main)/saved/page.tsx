import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthGate } from "@/features/auth/components/auth-gate";
import { SavedList } from "@/features/saved/components/saved-list";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Screen, ScreenHeader } from "@/shared/layout/screen";

const copy = messages.saved;

export const metadata: Metadata = { title: copy.metaTitle };

/** The list is read from the device, so it works offline; the account keeps it in step (ADR-026). */
export default function SavedPage() {
  return (
    <Screen>
      {/* Members only: anyone without a live session goes to sign-in and back. */}
      <Suspense fallback={null}>
        <AuthGate returnTo={routes.saved} />
      </Suspense>
      <ScreenHeader title={copy.title} />
      <main className="flex flex-1 flex-col pt-2">
        <SavedList />
      </main>
    </Screen>
  );
}
