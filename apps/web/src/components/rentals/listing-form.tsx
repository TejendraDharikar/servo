"use client";

import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { CreateListingRequest, HostListingDto } from "@servo/contracts";
import { FormAlert, FormField, SelectField, TextareaField } from "@/components/auth/form-field";
import { RemoteImage } from "@/components/ui/remote-image";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { MAX_STAY, ROOM_TYPE_LABEL } from "@/lib/rentals";

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

const listingSchema = z
  .object({
    title: z.string().trim().min(5, "Give the room a title of at least 5 characters.").max(120),
    description: z.string().trim().min(20, "Describe the room in at least 20 characters.").max(4000),
    area: z.string().trim().min(2, "Enter the neighbourhood or city.").max(120),
    address: z.string().trim().min(5, "Enter the full address.").max(300),
    roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_PLACE"], { error: "Choose a room type." }),
    stayType: z.enum(["MONTHLY", "NIGHTLY"], { error: "Choose monthly or nightly." }),
    price: z
      .number({ error: "Enter a price." })
      .gt(0, "Price must be more than zero.")
      .max(1_000_000, "That price is too high."),
    /** Kept as text so an empty box means "no deposit". */
    deposit: z
      .string()
      .trim()
      .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0), "Enter an amount, or leave it empty."),
    availableFrom: z.string().min(1, "Choose a date."),
    minStay: z.number({ error: "Enter the minimum stay." }).int("Use a whole number.").min(1, "At least 1."),
    furnished: z.boolean(),
    houseRules: z.string().trim().max(2000, "Keep the house rules under 2000 characters."),
    photoUrl: z
      .string()
      .trim()
      .max(2048)
      .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://"),
  })
  .refine((v) => v.minStay <= MAX_STAY[v.stayType], {
    message: "That's longer than renters can ask for (24 months or 90 nights).",
    path: ["minStay"],
  });

export type ListingFormValues = z.infer<typeof listingSchema>;
const FIELDS = [
  "title",
  "description",
  "area",
  "address",
  "roomType",
  "stayType",
  "price",
  "deposit",
  "availableFrom",
  "minStay",
  "houseRules",
  "photoUrl",
] as const;

export function emptyListingValues(today: string): ListingFormValues {
  return {
    title: "",
    description: "",
    area: "",
    address: "",
    roomType: "PRIVATE_ROOM",
    stayType: "MONTHLY",
    price: Number.NaN,
    deposit: "",
    availableFrom: today,
    minStay: 1,
    furnished: true,
    houseRules: "",
    photoUrl: "",
  };
}

export function listingToValues(listing: HostListingDto): ListingFormValues {
  return {
    title: listing.title,
    description: listing.description,
    area: listing.area,
    address: listing.address,
    roomType: listing.roomType,
    stayType: listing.stayType,
    price: listing.price,
    deposit: listing.deposit === null ? "" : String(listing.deposit),
    availableFrom: listing.availableFrom,
    minStay: listing.minStay,
    furnished: listing.furnished,
    houseRules: listing.houseRules ?? "",
    photoUrl: listing.photoUrl ?? "",
  };
}

/** Form values -> API body. Empty optional fields are cleared (stored as null). */
export function toListingRequest(values: ListingFormValues): CreateListingRequest {
  return {
    ...values,
    deposit: values.deposit === "" ? null : Number(values.deposit),
    houseRules: values.houseRules || null,
    photoUrl: values.photoUrl || null,
  };
}

interface ListingFormProps {
  defaultValues: ListingFormValues;
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (values: ListingFormValues) => Promise<unknown>;
}

export function ListingForm({ defaultValues, submitLabel, pending, error, onSubmit }: ListingFormProps) {
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ListingFormValues>({ resolver: zodResolver(listingSchema), defaultValues });

  const stayType = useWatch({ control, name: "stayType" });
  const photoUrl = useWatch({ control, name: "photoUrl" });
  const unit = stayType === "MONTHLY" ? "month" : "night";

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

      <FormField
        id="title"
        label="Title"
        placeholder="e.g. Bright double room near the park"
        error={errors.title?.message}
        {...register("title")}
      />
      <TextareaField
        id="description"
        label="Description"
        rows={5}
        placeholder="The room, who you share with, what's nearby, what's included…"
        error={errors.description?.message}
        {...register("description")}
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField id="stayType" label="Rented" error={errors.stayType?.message} {...register("stayType")}>
          <option value="MONTHLY">By the month (longer stays)</option>
          <option value="NIGHTLY">By the night (short stays)</option>
        </SelectField>
        <SelectField id="roomType" label="Room type" error={errors.roomType?.message} {...register("roomType")}>
          {Object.entries(ROOM_TYPE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <FormField
          id="price"
          label={`Price per ${unit} (USD)`}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          error={errors.price?.message}
          {...register("price", { valueAsNumber: true })}
        />
        <FormField
          id="deposit"
          label="Deposit (USD)"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          hint="Optional. Paid to you directly, not through Servo. Around one month's rent is common for monthly rooms; check local limits."
          error={errors.deposit?.message}
          {...register("deposit")}
        />
        <FormField
          id="minStay"
          label={`Minimum stay (${unit}s)`}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_STAY[stayType ?? "MONTHLY"]}
          step={1}
          error={errors.minStay?.message}
          {...register("minStay", { valueAsNumber: true })}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="area"
          label="Area"
          placeholder="e.g. Northside"
          hint="Public: the neighbourhood or city."
          error={errors.area?.message}
          {...register("area")}
        />
        <FormField
          id="address"
          label="Full address"
          placeholder="Street, number, flat"
          hint="Private: shown only to a renter you accept."
          error={errors.address?.message}
          {...register("address")}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
        <FormField
          id="availableFrom"
          label="Available from"
          type="date"
          error={errors.availableFrom?.message}
          {...register("availableFrom")}
        />
        <label className="mt-7 flex items-center gap-2.5 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-brand-primary" {...register("furnished")} />
          Furnished
        </label>
      </div>

      <TextareaField
        id="houseRules"
        label="House rules"
        rows={3}
        placeholder="Smoking, pets, guests, quiet hours…"
        hint="Optional"
        error={errors.houseRules?.message}
        {...register("houseRules")}
      />

      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[1fr_160px]">
        <FormField
          id="photoUrl"
          label="Photo link"
          type="url"
          placeholder="https://…"
          hint="Optional. A landscape photo of the room works best."
          error={errors.photoUrl?.message}
          {...register("photoUrl")}
        />
        <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
          <RemoteImage
            src={isHttpUrl(photoUrl ?? "") ? photoUrl : null}
            alt="Room photo preview"
            sizes="160px"
            className="object-cover"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-zinc-100 pt-5">
        <Link
          href="/hosting"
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
