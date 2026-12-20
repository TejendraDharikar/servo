"use client";

import { useMemo, useState } from "react";
import { useController, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CANCELLATION_POLICY_INFO, type CancellationPolicy } from "@servo/contracts";
import { Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { FormAlert, FormField, TextareaField } from "@/components/auth/form-field";
import { InitialsFallback } from "@/components/ui/remote-image";
import { PhotoInput } from "@/components/ui/photo-input";
import { useMyProviderProfile, useUpdateMyProfile } from "@/hooks/use-provider-workspace";
import { applyApiFieldErrors } from "@/lib/form-errors";

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === "" || /^https?:\/\/\S+$/i.test(value), "Enter a full link starting with https://");

const profileSchema = z.object({
  profession: z.string().trim().max(100, "Keep it under 100 characters."),
  location: z.string().trim().max(120, "Keep it under 120 characters."),
  avatarUrl: optionalUrl,
  bio: z.string().trim().max(2000, "Keep it under 2000 characters."),
  cancellationPolicy: z.enum(["FLEXIBLE", "STANDARD", "STRICT"]),
});

type ProfileValues = z.infer<typeof profileSchema>;
const FIELDS = ["profession", "location", "avatarUrl", "bio", "cancellationPolicy"] as const;
const POLICIES = Object.keys(CANCELLATION_POLICY_INFO) as CancellationPolicy[];

export default function DashboardProfilePage() {
  const profileQuery = useMyProviderProfile();
  const profile = profileQuery.data;

  // Empty strings clear a field: the API stores them as null.
  const values = useMemo<ProfileValues | undefined>(
    () =>
      profile && {
        profession: profile.profession ?? "",
        location: profile.location ?? "",
        avatarUrl: profile.avatarUrl ?? "",
        bio: profile.bio ?? "",
        cancellationPolicy: profile.cancellationPolicy,
      },
    [profile],
  );

  return (
    <ProfileGate state={profileQuery}>
      {profile && values && <ProfileForm name={profile.name} values={values} />}
    </ProfileGate>
  );
}

function ProfileForm({ name, values }: { name: string; values: ProfileValues }) {
  const updateProfile = useUpdateMyProfile();
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    // Keeps the form in step with the saved profile (also after a successful save).
    values,
  });

  const avatar = useController({ control, name: "avatarUrl" });
  const [uploading, setUploading] = useState(false);

  const onSubmit = handleSubmit((input) =>
    updateProfile.mutate(input, {
      onError: (error) => applyApiFieldErrors(error, setError, FIELDS),
    }),
  );

  return (
    <Panel title="Public profile">
      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        <FormAlert message={updateProfile.error?.message} />
        <FormAlert
          tone="success"
          message={updateProfile.isSuccess && !isDirty ? "Profile saved." : undefined}
        />

        <PhotoInput
          id="avatarUrl"
          label="Profile photo"
          shape="square"
          value={/^https?:\/\/\S+$/i.test(avatar.field.value ?? "") ? avatar.field.value : ""}
          onChange={avatar.field.onChange}
          onUploadingChange={setUploading}
          hint="A square photo of you. Without one, your initials are shown."
          error={errors.avatarUrl?.message}
          fallback={<InitialsFallback name={name} className="text-xl" />}
        />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            id="profession"
            label="Profession"
            placeholder="e.g. Licensed electrician"
            error={errors.profession?.message}
            {...register("profession")}
          />
          <FormField
            id="location"
            label="Service area"
            placeholder="e.g. Central District"
            hint="Customers filter by this."
            error={errors.location?.message}
            {...register("location")}
          />
        </div>

        <TextareaField
          id="bio"
          label="About you"
          rows={5}
          placeholder="Experience, certifications, what customers can expect…"
          error={errors.bio?.message}
          {...register("bio")}
        />

        <fieldset aria-describedby="cancellation-policy-hint">
          <legend className="mb-1 block text-sm font-medium leading-none">Cancellation policy</legend>
          <p id="cancellation-policy-hint" className="mb-3 text-xs text-brand-muted">
            Shown when customers book. Cancelling an accepted job later than this, by them or by you, needs a reason and
            counts as a late cancellation. Bookings keep the policy they were made under.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {POLICIES.map((policy) => (
              <label
                key={policy}
                className="cursor-pointer rounded-lg border border-zinc-200 p-3 text-sm transition-colors hover:border-brand-primary has-[:checked]:border-brand-primary has-[:checked]:bg-brand-lavender has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
              >
                <input type="radio" value={policy} className="sr-only" {...register("cancellationPolicy")} />
                <span className="block font-semibold text-brand-text">{CANCELLATION_POLICY_INFO[policy].label}</span>
                <span className="block text-xs text-brand-muted">{CANCELLATION_POLICY_INFO[policy].description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updateProfile.isPending || uploading || !isDirty}
            className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {updateProfile.isPending ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
