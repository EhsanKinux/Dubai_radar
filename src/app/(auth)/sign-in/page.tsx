import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthNotice } from "@/features/auth/components/auth-notice";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

const copy = messages.auth.signIn;

export const metadata: Metadata = {
  title: copy.metaTitle,
};

export default function SignInPage() {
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

      <SignInForm className="mt-8" />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {copy.switchPrompt}{" "}
        <Link
          href={routes.signUp}
          className="-my-3 inline-block py-3 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.switchAction}
        </Link>
      </p>
    </>
  );
}
