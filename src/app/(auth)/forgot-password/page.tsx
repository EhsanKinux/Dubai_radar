import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { ParentLink } from "@/shared/layout/parent-link";

const copy = messages.auth.forgotPassword;

export const metadata: Metadata = { title: copy.metaTitle };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
        {copy.title}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{copy.subtitle}</p>

      <ForgotPasswordForm className="mt-8" />

      <p className="mt-6 text-center text-sm">
        <ParentLink
          href={routes.signIn}
          className="-my-3 inline-block py-3 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.backToSignIn}
        </ParentLink>
      </p>
    </>
  );
}
