"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { PasswordField } from "@/shared/ui/password-field";

import { changeEmailAction } from "../actions";
import { changeEmailSchema, type ChangeEmailValues } from "../schemas";

const copy = messages.profile;

export function ChangeEmailButton({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {copy.security.changeEmail}
      </Button>
      <DialogSheet open={open} onClose={() => setOpen(false)} title={copy.changeEmail.title}>
        {open ? <ChangeEmailForm hasPassword={hasPassword} onClose={() => setOpen(false)} /> : null}
      </DialogSheet>
    </>
  );
}

function ChangeEmailForm({ hasPassword, onClose }: { hasPassword: boolean; onClose: () => void }) {
  const [sentTo, setSentTo] = useState<string>();
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { newEmail: "", currentPassword: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(changeEmailAction, setError, () =>
    setSentTo(getValues("newEmail").trim()),
  );

  if (sentTo) {
    return (
      <div role="status" className="grid gap-4">
        <MailCheck aria-hidden="true" className="size-10 text-primary" />
        <h3 className="font-semibold text-foreground">{copy.changeEmail.sentTitle}</h3>
        <p className="text-pretty text-muted-foreground">{copy.changeEmail.sentBody(sentTo)}</p>
        <Button type="button" variant="secondary" onClick={onClose}>
          {messages.common.close}
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
      <p className="text-pretty text-muted-foreground">{copy.changeEmail.body}</p>
      <Field id="new-email" label={copy.changeEmail.newEmail} error={errors.newEmail?.message}>
        <Input
          id="new-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={errors.newEmail ? true : undefined}
          aria-describedby={fieldDescriptionId("new-email")}
          {...register("newEmail")}
        />
      </Field>
      {hasPassword ? (
        <Field id="email-password" label={copy.currentPassword} error={errors.currentPassword?.message}>
          <PasswordField
            id="email-password"
            autoComplete="current-password"
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={fieldDescriptionId("email-password")}
            {...register("currentPassword")}
          />
        </Field>
      ) : null}
      <FormError message={formError} />
      <Button type="submit" disabled={isPending}>
        {isPending ? copy.changeEmail.submitting : copy.changeEmail.submit}
      </Button>
    </form>
  );
}
