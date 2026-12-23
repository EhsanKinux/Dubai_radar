"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { signInSchema, type SignInValues } from "@/entities/session/schemas";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { PasswordField } from "@/shared/ui/password-field";

import { signInAction } from "../actions";
import { AuthDivider } from "./auth-divider";
import { GoogleButton } from "./google-button";

const copy = messages.auth;

export function SignInForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(signInAction, setError);

  return (
    <div className={cn("grid gap-6", className)}>
      {/* Our messages replace the browser's validation bubbles. */}
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
        <Field id="sign-in-email" label={copy.fields.email} error={errors.email?.message}>
          <Input
            id="sign-in-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-in-email")}
            {...register("email")}
          />
        </Field>

        <Field id="sign-in-password" label={copy.fields.password} error={errors.password?.message}>
          <PasswordField
            id="sign-in-password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-in-password")}
            {...register("password")}
          />
        </Field>

        <Link
          href={routes.forgotPassword}
          className="-my-3 justify-self-end py-3 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.signIn.forgotPassword}
        </Link>

        <FormError message={formError} />

        <Button type="submit" disabled={isPending}>
          {isPending ? copy.signIn.submitting : copy.signIn.submit}
        </Button>
      </form>

      <AuthDivider />
      <GoogleButton from="sign-in" />
    </div>
  );
}
