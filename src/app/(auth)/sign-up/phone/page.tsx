import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthNotice } from "@/features/auth/components/auth-notice";
import { GooglePhoneForm } from "@/features/auth/components/google-phone-form";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

const copy = messages.auth.googlePhone;

export const metadata: Metadata = { title: copy.metaTitle };

/** After Google, before the account exists: every account has a UAE mobile number. */
export default function GooglePhonePage() {
  return (
    <>
      <h1 className="font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
        {copy.title}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{copy.subtitle}</p>

      <div className="mt-6 empty:hidden">
        <Suspense fallback={null}>
          <AuthNotice />
        </Suspense>
      </div>

      <GooglePhoneForm className="mt-8" />

      <p className="mt-6 text-center text-sm">
        <Link
          href={routes.signUp}
          className="-my-3 inline-block py-3 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.startAgain}
        </Link>
      </p>
    </>
  );
}
