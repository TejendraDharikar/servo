"use client";

import { useState } from "react";
import Link from "next/link";
import { useController, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { CreateServiceRequest } from "@servo/contracts";
import { FormAlert, FormField, SelectField, TextareaField } from "@/components/auth/form-field";
import { PhotoInput } from "@/components/ui/photo-input";
import { FormSection } from "@/components/dashboard/dashboard-shell";
import { WeeklyHoursEditor, rowProblem, rowsToHours, toRows, type DayRow } from "@/components/dashboard/weekly-hours-editor";
import { useMyAvailability } from "@/hooks/use-availability";
import { useCategories } from "@/hooks/use-catalog";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { formatDuration } from "@/lib/format";

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

/** Job lengths on offer; a booking holds this much of the provider's day. */
const DURATIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480, 540, 600];

const serviceSchema = z.object({
  categoryId: z.string().min(1, "Choose a category."),
  name: z.string().trim().min(3, "Name must be at least 3 characters.").max(120),
  description: z.string().trim().max(2000, "Keep it under 2000 characters."),
  price: z
    .number({ error: "Enter a price." })
    .min(0, "Price cannot be negative.")
    .max(1_000_000, "That price is too high."),
  durationMinutes: z.number({ error: "Choose how long the job takes." }).int().min(30).max(600),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://"),
  /** Set from the "When customers can book it" section, outside the fields above. */
  hours: z.array(z.object({ weekday: z.number(), startMinute: z.number(), endMinute: z.number() })).nullable(),
});

export type ServiceFormValues = z.infer<typeof serviceSchema>;
const FIELDS = ["categoryId", "name", "description", "price", "durationMinutes", "imageUrl", "hours"] as const;

export const emptyServiceValues: ServiceFormValues = {
  categoryId: "",
  name: "",
  description: "",
  price: Number.NaN,
  durationMinutes: 120,
  imageUrl: "",
  hours: null,
};

/** Form values -> API body. Empty optional text clears the field (the API stores null). */
export function toServiceRequest(values: ServiceFormValues): CreateServiceRequest {
  return { ...values };
}

interface ServiceFormProps {
  defaultValues: ServiceFormValues;
  /** The service's category when editing. It stays selectable even if an admin has hidden it. */
  currentCategory?: { id: string; name: string };
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  /** Resolves on success; rejections are shown on the form. */
  onSubmit: (values: ServiceFormValues) => Promise<unknown>;
}

export function ServiceForm({ defaultValues, currentCategory, submitLabel, pending, error, onSubmit }: ServiceFormProps) {
  const { data: categories, isPending: categoriesLoading } = useCategories();
  const retiredCategory =
    currentCategory && categories && !categories.some((c) => c.id === currentCategory.id) ? currentCategory : null;
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues,
  });

  const photo = useController({ control, name: "imageUrl" });
  const hours = useController({ control, name: "hours" });
  const [uploading, setUploading] = useState(false);
  const myHours = useMyAvailability().data?.hours;
  const [limited, setLimited] = useState(defaultValues.hours !== null);
  const [rows, setRows] = useState<DayRow[] | null>(() => (defaultValues.hours ? toRows(defaultValues.hours) : null));
  const hoursProblem = !limited
    ? null
    : rows?.some(rowProblem)
      ? "Fix the times above."
      : rows && !rows.some((row) => row.open)
        ? "Tick at least one day, or choose whenever you're working."
        : null;
  const setHours = (next: DayRow[] | null, on = limited) => {
    setRows(next);
    hours.field.onChange(on && next && !next.some(rowProblem) ? rowsToHours(next) : null);
  };
  // A length saved before this list existed still shows up as a choice.
  const durations = DURATIONS.includes(defaultValues.durationMinutes)
    ? DURATIONS
    : [...DURATIONS, defaultValues.durationMinutes].sort((a, b) => a - b);

  const submit = handleSubmit(async (values) => {
    if (hoursProblem) return;
    try {
      await onSubmit(values);
    } catch (err) {
      applyApiFieldErrors(err, setError, FIELDS);
    }
  });

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <FormAlert message={error?.message} />

      <FormSection step={1} title="The basics" description="What customers see first in search.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            id="name"
            label="Service name"
            placeholder="e.g. Deep kitchen cleaning"
            error={errors.name?.message}
            {...register("name")}
          />
          <SelectField
            id="categoryId"
            label="Category"
            disabled={categoriesLoading}
            error={errors.categoryId?.message}
            {...register("categoryId")}
          >
            <option value="">{categoriesLoading ? "Loading…" : "Choose a category"}</option>
            {categories?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
            {retiredCategory && (
              <option value={retiredCategory.id}>{retiredCategory.name} (no longer offered to new services)</option>
            )}
          </SelectField>
        </div>

        <TextareaField
          id="description"
          label="Description"
          rows={4}
          placeholder="What's included, what customers should prepare…"
          error={errors.description?.message}
          {...register("description")}
        />
      </FormSection>

      <FormSection step={2} title="Price and length" description="Customers see the price up front.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            id="price"
            label="Starting price (USD)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="e.g. 89"
            error={errors.price?.message}
            {...register("price", { valueAsNumber: true })}
          />
          <SelectField
            id="durationMinutes"
            label="How long it takes"
            hint="Customers book this much of your day."
            error={errors.durationMinutes?.message}
            {...register("durationMinutes", { valueAsNumber: true })}
          >
            {durations.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </SelectField>
        </div>
      </FormSection>

      <FormSection step={3} title="When customers can book it" description="Most services fit any time you work.">
        <fieldset className="space-y-3">
          <legend className="sr-only">When customers can book it</legend>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200 px-4 py-3 text-sm transition-colors hover:border-brand-primary/50 has-[:checked]:border-brand-primary has-[:checked]:bg-brand-lavender/60">
            <input
              type="radio"
              name="service-hours-mode"
              id="service-hours-any"
              checked={!limited}
              onChange={() => {
                setLimited(false);
                setHours(rows, false);
              }}
              className="h-4 w-4 accent-brand-primary"
            />
            Whenever I&apos;m working
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200 px-4 py-3 text-sm transition-colors hover:border-brand-primary/50 has-[:checked]:border-brand-primary has-[:checked]:bg-brand-lavender/60">
            <input
              type="radio"
              name="service-hours-mode"
              id="service-hours-limited"
              checked={limited}
              onChange={() => {
                setLimited(true);
                // Start from the provider's own hours: they can only narrow those.
                setHours(rows ?? toRows(myHours ?? [], { start: "09:00", end: "17:00" }), true);
              }}
              className="h-4 w-4 accent-brand-primary"
            />
            Only on some days or at some times
          </label>
          {limited && rows && (
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-1">
              <p className="pt-3 text-xs text-brand-muted">
                These only narrow your{" "}
                <Link href="/dashboard/availability" className="font-semibold text-brand-primary hover:underline">
                  working hours
                </Link>
                : a job has to fit both, and your time off still applies.
              </p>
              <WeeklyHoursEditor rows={rows} onChange={(next) => setHours(next)} idPrefix="service-hours" closedLabel="Not offered" />
            </div>
          )}
          {(hoursProblem || errors.hours?.message) && (
            <p role="alert" className="text-xs text-red-600">
              {hoursProblem ?? errors.hours?.message}
            </p>
          )}
        </fieldset>
      </FormSection>

      <FormSection step={4} title="Photo" description="Services with a photo get booked more.">
        <PhotoInput
          id="imageUrl"
          label="Photo"
          value={isHttpUrl(photo.field.value ?? "") ? photo.field.value : ""}
          onChange={photo.field.onChange}
          onUploadingChange={setUploading}
          hint="Optional. A landscape photo works best."
          error={errors.imageUrl?.message}
        />
      </FormSection>

      {/* Stays in view while the form scrolls. */}
      <div className="sticky bottom-4 z-10 flex justify-end gap-3 rounded-2xl border border-white bg-white/85 p-3 shadow-xl shadow-brand-primary/10 backdrop-blur">
        <Link
          href="/dashboard/services"
          className="rounded-xl border border-zinc-200 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending || uploading}
          className="btn-brand px-5 py-2.5 text-sm"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
