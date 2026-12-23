import { z } from "zod";

import { messages } from "@/shared/i18n";

import { normalizeUaeMobile } from "./lib/uae-phone";

const errors = messages.auth.errors;

/**
 * Shared by the forms (instant feedback) and the Server Actions (the check
 * that counts before the backend checks again). Keep them free of
 * output-changing transforms so the form's input and output types stay
 * identical; the backend normalises the phone number.
 */
const email = z.string().trim().min(1, errors.emailRequired).pipe(z.email(errors.emailInvalid));

const newPassword = z
  .string()
  .min(1, errors.passwordRequired)
  .min(8, errors.passwordTooShort)
  .max(128, errors.passwordTooLong);

export const phoneSchema = z
  .string()
  .trim()
  .min(1, errors.phoneRequired)
  .refine((value) => normalizeUaeMobile(value) !== null, errors.phoneInvalid);

export const signInSchema = z.object({
  email,
  // No minimum length here: rules may have changed since the account was made.
  password: z.string().min(1, errors.passwordRequired).max(128, errors.passwordTooLong),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(1, errors.fullNameRequired).max(80, errors.fullNameTooLong),
  email,
  phone: phoneSchema,
  password: newPassword,
});

export const googlePhoneSchema = z.object({ phone: phoneSchema });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: newPassword,
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type GooglePhoneValues = z.infer<typeof googlePhoneSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
