"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { PasswordField } from "@/shared/ui/password-field";

import { changePasswordAction } from "../actions";
import { changePasswordSchema, type ChangePasswordValues } from "../schemas";

const copy = messages.profile;

/** Change the password, or add a first one to a Google-only account. */
export function ChangePasswordButton({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  const label = hasPassword ? copy.security.changePassword : copy.security.addPassword;
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <DialogSheet
        open={open}
        onClose={() => setOpen(false)}
        title={hasPassword ? copy.changePassword.title : copy.changePassword.addTitle}
      >
        {open ? <ChangePasswordForm hasPassword={hasPassword} onClose={() => setOpen(false)} /> : null}
      </DialogSheet>
    </>
  );
}

function ChangePasswordForm({ hasPassword, onClose }: { hasPassword: boolean; onClose: () => void }) {
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(changePasswordAction, setError, () => setDone(true));

  if (done) {
    return (
      <div role="status" className="grid gap-4">
        <CircleCheck aria-hidden="true" className="size-10 text-primary" />
        <p className="text-pretty text-foreground">{copy.changePassword.done}</p>
        <Button type="button" variant="secondary" onClick={onClose}>
          {messages.common.close}
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
      <p className="text-pretty text-muted-foreground">
        {hasPassword ? copy.changePassword.body : copy.changePassword.addBody}
      </p>
      {hasPassword ? (
        <Field id="password-current" label={copy.currentPassword} error={errors.currentPassword?.message}>
          <PasswordField
            id="password-current"
            autoComplete="current-password"
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={fieldDescriptionId("password-current")}
            {...register("currentPassword")}
          />
        </Field>
      ) : null}
      <Field
        id="password-new"
        label={messages.auth.fields.newPassword}
        hint={messages.auth.fields.passwordHint}
        error={errors.newPassword?.message}
      >
        <PasswordField
          id="password-new"
          autoComplete="new-password"
          aria-invalid={errors.newPassword ? true : undefined}
          aria-describedby={fieldDescriptionId("password-new")}
          {...register("newPassword")}
        />
      </Field>
      <FormError message={formError} />
      <Button type="submit" disabled={isPending}>
        {isPending ? copy.changePassword.submitting : copy.changePassword.submit}
      </Button>
    </form>
  );
}
