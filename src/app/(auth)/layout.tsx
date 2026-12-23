import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { RememberWantedPage } from "@/features/auth/components/remember-wanted-page";
import { Logo } from "@/shared/brand/logo";
import { RadarEmblem } from "@/shared/brand/radar-emblem";
import { Skyline } from "@/shared/brand/skyline";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

/**
 * Shared frame for sign-in and sign-up. One column on phones; from `lg` up a
 * brand panel sits beside the form. The panel pins `data-theme="dark"` so it
 * stays night navy when the rest of the app is in the light theme.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Suspense fallback={null}>
        <RememberWantedPage />
      </Suspense>
      <aside
        data-theme="dark"
        className="relative hidden flex-col justify-between overflow-hidden border-e border-border bg-background p-12 text-foreground lg:flex"
      >
        <Logo />
        <RadarEmblem className="mx-auto size-72" />
        <div className="relative z-10 max-w-sm pb-28">
          <p className="font-display text-5xl leading-[1.05] text-balance">
            {messages.auth.panelTitle}
          </p>
          <p className="mt-4 text-pretty text-muted-foreground">{messages.auth.panelBody}</p>
        </div>
        <Skyline className="absolute inset-x-0 bottom-0 text-brand-night-raised" />
      </aside>

      <div className="flex min-w-0 flex-col px-safe pt-safe pb-safe">
        <header className="flex h-11 shrink-0 items-center justify-between">
          <Logo className="lg:invisible" />
          <Button asChild variant="ghost" size="icon" className="-me-2.5 text-muted-foreground">
            <Link href={routes.home} aria-label={messages.common.close}>
              <X />
            </Link>
          </Button>
        </header>

        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
