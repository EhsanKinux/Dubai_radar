import type { Metadata } from "next";
import Link from "next/link";

import { routes } from "@/config/routes";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { messages } from "@/i18n";

const copy = messages.auth.signUp;

export const metadata: Metadata = {
  title: copy.metaTitle,
};

export default function SignUpPage() {
  return (
    <>
      <h1 className="font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
        {copy.title}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{copy.subtitle}</p>

      <SignUpForm className="mt-8" />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {copy.switchPrompt}{" "}
        <Link
          href={routes.signIn}
          className="-my-3 inline-block py-3 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.switchAction}
        </Link>
      </p>
    </>
  );
}
