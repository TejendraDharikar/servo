"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { UpsertHostProfileRequest } from "@servo/contracts";
import { FormAlert, FormField, TextareaField } from "@/components/auth/form-field";
import { applyApiFieldErrors } from "@/lib/form-errors";

const hostProfileSchema = z.object({
  about: z
    .string()
    .trim()
    .min(20, "Tell renters a little about yourself (at least 20 characters).")
    .max(1000, "Keep it under 1000 characters."),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s().-]{7,20}$/, "Enter a phone number renters can reach you on."),
});

const FIELDS = ["about", "phone"] as const;

interface HostProfileFormProps {
  defaultValues: UpsertHostProfileRequest;
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (values: UpsertHostProfileRequest) => Promise<unknown>;
  cancel?: React.ReactNode;
}

export function HostProfileForm({ defaultValues, submitLabel, pending, error, onSubmit, cancel }: HostProfileFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UpsertHostProfileRequest>({ resolver: zodResolver(hostProfileSchema), defaultValues });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (err) {
      applyApiFieldErrors(err, setError, FIELDS);
    }
  });

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <FormAlert message={error?.message} />
      <TextareaField
        id="about"
        label="About you"
        rows={4}
        placeholder="Who you are, who lives there, what the place is like to live in…"
        hint="Shown on your rooms. Renters choose hosts they feel they know a little."
        error={errors.about?.message}
        {...register("about")}
      />
      <FormField
        id="phone"
        label="Phone number"
        type="tel"
        autoComplete="tel"
        placeholder="e.g. +1 555 0100"
        hint="Private. Shared only with a renter once you accept their request."
        error={errors.phone?.message}
        {...register("phone")}
      />
      <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5">
        {cancel}
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
