import Link from "next/link";

import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { messages } from "@/i18n";

import { getCurrentUser } from "../server/session";
import { SignOutButton } from "./sign-out-button";

const copy = messages.profile;

/**
 * Who is using the app, or how to sign in. Reads the session cookie, so
 * render it inside <Suspense> with `AccountPanelSkeleton` as the fallback.
 */
export async function AccountPanel() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <section
        aria-labelledby="account-panel-title"
        className="rounded-2xl border border-border bg-card p-4"
      >
        <h2 id="account-panel-title" className="font-semibold text-foreground">
          {copy.guestTitle}
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{copy.guestBody}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button asChild size="sm">
            <Link href={routes.signUp}>{messages.onboarding.createAccount}</Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={routes.signIn}>{messages.auth.signIn.submit}</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="account-panel-title"
      className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4"
    >
      <div
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center rounded-full bg-raised font-display text-2xl text-primary"
      >
        {user.name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <h2 id="account-panel-title" className="truncate font-semibold text-foreground">
          {user.name}
        </h2>
        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
      </div>
    </section>
  );
}

export function AccountPanelSkeleton() {
  return <div aria-hidden="true" className="h-[5.5rem] animate-pulse rounded-2xl bg-card" />;
}

/**
 * Sign-out, shown only to someone who is signed in. Kept apart from the
 * settings above it. Reads the session cookie: render inside <Suspense>.
 */
export async function SignOutPanel() {
  const user = await getCurrentUser();
  return user ? <SignOutButton /> : null;
}
