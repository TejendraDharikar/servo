import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  email: z.email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    // bcrypt only uses the first 72 bytes
    .max(72, "Password must be at most 72 characters."),
  phone: z.string().trim().max(30).optional(),
  role: z.enum(["CUSTOMER", "PROVIDER"]).optional(),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const newPassword = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.");

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  /** Empty clears it. */
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === "" || /^\+?[\d\s().-]{7,20}$/.test(v), "Enter a phone number people can reach you on.")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword,
});

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "This link is missing its code. Open the link from the email again.").max(200),
  password: newPassword,
});

export const confirmEmailSchema = z.object({
  token: z.string().min(1, "This link is missing its code. Open the link from the email again.").max(200),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password to confirm."),
});
