import Link from "next/link";

import { formatUaeMobile } from "@/entities/session/lib/uae-phone";
import { getCurrentUser } from "@/entities/session/server/session";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

import { EditProfileButton } from "./edit-profile-button";
import { getAccountSecurity } from "../server/account";
import { ResendVerificationButton } from "./resend-verification-button";
import { SignOutButton } from "./sign-out-button";

const copy = messages.profile;

/**
 * Who is using the app, or how to sign in. Reads the session cookie, so
 * render it inside <Suspense> with `AccountPanelSkeleton` as the fallback.
 */
export async function AccountPanel() {
  const [user, security] = await Promise.all([getCurrentUser(), getAccountSecurity()]);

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
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full bg-raised font-display text-2xl text-primary"
        >
          {user.name.charAt(0).toUpperCase()}
        </div>
        <h2 id="account-panel-title" className="min-w-0 flex-1 truncate font-semibold text-foreground">
          {user.name}
        </h2>
        <EditProfileButton name={user.name} phone={user.phone} hasPassword={security?.hasPassword ?? true} />
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">{copy.phone}</dt>
          <dd className="font-semibold text-foreground tabular-nums">
            <span dir="ltr">{formatUaeMobile(user.phone)}</span>
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">{copy.email}</dt>
          <dd className="min-w-0 truncate text-end font-semibold text-foreground">{user.email}</dd>
        </div>
      </dl>

      {user.emailVerified ? null : (
        <div className="mt-4 grid gap-3 rounded-xl bg-raised p-3">
          <div className="text-sm text-pretty text-foreground">
            <p className="font-semibold">{copy.emailUnconfirmed}</p>
            <p className="mt-0.5 text-muted-foreground">{copy.emailUnconfirmedBody}</p>
          </div>
          <ResendVerificationButton />
        </div>
      )}
    </section>
  );
}

export function AccountPanelSkeleton() {
  return <div aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-card" />;
}

/**
 * Sign-out, shown only to someone who is signed in. Kept apart from the
 * settings above it. Reads the session cookie: render inside <Suspense>.
 */
export async function SignOutPanel() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="grid gap-3">
      <SignOutButton />
      <SignOutButton everywhere className="text-muted-foreground" />
    </div>
  );
}
