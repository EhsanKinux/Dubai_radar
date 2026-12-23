import { ChevronRight, Download } from "lucide-react";
import Link from "next/link";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

import { getAccountSecurity } from "../server/account";
import { ChangeEmailButton } from "./change-email-button";
import { ChangePasswordButton } from "./change-password-button";
import { DeleteAccountButton } from "./delete-account-button";

const copy = messages.profile.security;

const row = "flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3";

/**
 * Email, password, devices, data download and deletion. Reads the session:
 * render inside <Suspense>.
 */
export async function SecuritySection() {
  const security = await getAccountSecurity();
  if (!security) return null;

  return (
    <section aria-labelledby="profile-security-title" className="mt-4">
      <h2 id="profile-security-title" className="font-display text-[1.75rem] leading-tight text-foreground">
        {copy.title}
      </h2>
      <ul className="mt-2 divide-y divide-border">
        <li className={row}>
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{copy.email}</p>
            {security.pendingEmail ? (
              <p className="mt-1 text-sm text-pretty text-primary">{copy.pendingEmail(security.pendingEmail)}</p>
            ) : null}
          </div>
          <ChangeEmailButton hasPassword={security.hasPassword} />
        </li>
        <li className={row}>
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{copy.password}</p>
            {security.hasPassword ? null : <p className="text-sm text-muted-foreground">{copy.googleOnly}</p>}
          </div>
          <ChangePasswordButton hasPassword={security.hasPassword} />
        </li>
        <li>
          <Link
            href={routes.profileDevices}
            className={`${row} transition-colors duration-200 hover:text-primary`}
          >
            <span>
              <span className="block font-semibold text-foreground">{copy.devices}</span>
              <span className="block text-sm text-muted-foreground">
                {copy.devicesCount(security.sessions.length)}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground rtl:rotate-180" />
          </Link>
        </li>
        <li>
          {/* A plain link: the route handler answers with a file to save. */}
          <a href={routes.api.accountExport} download className={`${row} transition-colors duration-200 hover:text-primary`}>
            <span>
              <span className="block font-semibold text-foreground">{copy.download}</span>
              <span className="block text-sm text-muted-foreground">{copy.downloadHint}</span>
            </span>
            <Download aria-hidden="true" className="size-5 text-muted-foreground" />
          </a>
        </li>
      </ul>
      <div className="mt-6">
        <DeleteAccountButton hasPassword={security.hasPassword} />
      </div>
    </section>
  );
}

export function SecuritySectionSkeleton() {
  return <div aria-hidden="true" className="mt-4 h-80 animate-pulse rounded-2xl bg-card" />;
}
