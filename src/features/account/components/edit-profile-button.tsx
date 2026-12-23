"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { formatUaeMobile, normalizeUaeMobile } from "@/entities/session/lib/uae-phone";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { PasswordField } from "@/shared/ui/password-field";

import { updateProfileAction } from "../actions";
import { profileSchema, type ProfileValues } from "../schemas";

const copy = messages.profile;
const fields = messages.auth.fields;

type EditProfileButtonProps = {
  name: string;
  /** E.164, as stored. */
  phone: string;
  /** Google-only accounts change the phone without a password. */
  hasPassword: boolean;
};

/** "Edit" on the account card: name freely, mobile with the password. */
export function EditProfileButton({ name, phone, hasPassword }: EditProfileButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Pencil />
        {copy.edit}
      </Button>
      <DialogSheet open={open} onClose={() => setOpen(false)} title={copy.editProfile.title}>
        {/* Remounted on every open, so it starts from the saved details. */}
        {open ? (
          <EditProfileForm name={name} phone={phone} hasPassword={hasPassword} onDone={() => setOpen(false)} />
        ) : null}
      </DialogSheet>
    </>
  );
}

function EditProfileForm({ name, phone, hasPassword, onDone }: EditProfileButtonProps & { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: name, phone: formatUaeMobile(phone), currentPassword: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(updateProfileAction, setError, onDone);
  const typedPhone = useWatch({ control, name: "phone" });
  const phoneChanged = normalizeUaeMobile(typedPhone ?? "") !== phone;
  const needsPassword = hasPassword && phoneChanged;

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
      <Field id="profile-name" label={fields.fullName} error={errors.fullName?.message}>
        <Input
          id="profile-name"
          autoComplete="name"
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={fieldDescriptionId("profile-name")}
          {...register("fullName")}
        />
      </Field>

      <Field id="profile-phone" label={fields.phone} hint={fields.phoneHint} error={errors.phone?.message}>
        <Input
          id="profile-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={fieldDescriptionId("profile-phone")}
          {...register("phone")}
        />
      </Field>

      {needsPassword ? (
        <Field
          id="profile-password"
          label={copy.currentPassword}
          hint={copy.editProfile.phoneNeedsPassword}
          error={errors.currentPassword?.message}
        >
          <PasswordField
            id="profile-password"
            autoComplete="current-password"
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={fieldDescriptionId("profile-password")}
            {...register("currentPassword")}
          />
        </Field>
      ) : null}

      <FormError message={formError} />

      <Button type="submit" disabled={isPending || !isDirty}>
        {isPending ? copy.editProfile.submitting : copy.editProfile.submit}
      </Button>
    </form>
  );
}
