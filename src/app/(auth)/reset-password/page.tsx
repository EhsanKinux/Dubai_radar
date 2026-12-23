import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { messages } from "@/shared/i18n";

const copy = messages.auth.resetPassword;

// The link carries a secret token: never send it on as a referrer.
export const metadata: Metadata = { title: copy.metaTitle, referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
        {copy.title}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{copy.subtitle}</p>

      <Suspense fallback={null}>
        <ResetPasswordForm className="mt-8" />
      </Suspense>
    </>
  );
}
