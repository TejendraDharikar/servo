"use client";

import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { CreateServiceRequest } from "@servo/contracts";
import { FormAlert, FormField, SelectField, TextareaField } from "@/components/auth/form-field";
import { RemoteImage } from "@/components/ui/remote-image";
import { useCategories } from "@/hooks/use-catalog";
import { applyApiFieldErrors } from "@/lib/form-errors";

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

const serviceSchema = z.object({
  categoryId: z.string().min(1, "Choose a category."),
  name: z.string().trim().min(3, "Name must be at least 3 characters.").max(120),
  description: z.string().trim().max(2000, "Keep it under 2000 characters."),
  price: z
    .number({ invalid_type_error: "Enter a price." })
    .min(0, "Price cannot be negative.")
    .max(1_000_000, "That price is too high."),
  durationEstimate: z.string().trim().max(50, "Keep it under 50 characters."),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://"),
});

export type ServiceFormValues = z.infer<typeof serviceSchema>;
const FIELDS = ["categoryId", "name", "description", "price", "durationEstimate", "imageUrl"] as const;

export const emptyServiceValues: ServiceFormValues = {
  categoryId: "",
  name: "",
  description: "",
  price: Number.NaN,
  durationEstimate: "",
  imageUrl: "",
};

/** Form values -> API body. Empty optional text clears the field (the API stores null). */
export function toServiceRequest(values: ServiceFormValues): CreateServiceRequest {
  return { ...values };
}

interface ServiceFormProps {
  defaultValues: ServiceFormValues;
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  /** Resolves on success; rejections are shown on the form. */
  onSubmit: (values: ServiceFormValues) => Promise<unknown>;
}

export function ServiceForm({ defaultValues, submitLabel, pending, error, onSubmit }: ServiceFormProps) {
  const { data: categories, isPending: categoriesLoading } = useCategories();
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

  const imageUrl = useWatch({ control, name: "imageUrl" });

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
        <FormField
          id="durationEstimate"
          label="Typical duration"
          placeholder="e.g. 2 - 3 hours"
          hint="Optional"
          error={errors.durationEstimate?.message}
          {...register("durationEstimate")}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[1fr_160px]">
        <FormField
          id="imageUrl"
          label="Photo link"
          type="url"
          placeholder="https://…"
          hint="Optional. A landscape photo works best."
          error={errors.imageUrl?.message}
          {...register("imageUrl")}
        />
        <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
          <RemoteImage
            src={isHttpUrl(imageUrl ?? "") ? imageUrl : null}
            alt="Service photo preview"
            sizes="160px"
            className="object-cover"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5">
        <Link
          href="/dashboard/services"
          className="rounded-xl border border-zinc-200 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Cancel
        </Link>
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
