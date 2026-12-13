"use client";

import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { FormAlert, FormField, TextareaField } from "@/components/auth/form-field";
import { InitialsFallback, RemoteImage } from "@/components/ui/remote-image";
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
});

type ProfileValues = z.infer<typeof profileSchema>;
const FIELDS = ["profession", "location", "avatarUrl", "bio"] as const;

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

  const avatarUrl = useWatch({ control, name: "avatarUrl" });
  const previewUrl = /^https?:\/\/\S+$/i.test(avatarUrl ?? "") ? avatarUrl : null;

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

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-brand-lavender bg-zinc-100">
            <RemoteImage
              src={previewUrl}
              alt="Profile photo preview"
              sizes="80px"
              className="object-cover"
              fallback={<InitialsFallback name={name} className="text-xl" />}
            />
          </div>
          <div className="flex-1">
            <FormField
              id="avatarUrl"
              label="Profile photo link"
              type="url"
              placeholder="https://…"
              hint="A link to a square photo of you. Leave empty to show your initials."
              error={errors.avatarUrl?.message}
              {...register("avatarUrl")}
            />
          </div>
        </div>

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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updateProfile.isPending || !isDirty}
            className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {updateProfile.isPending ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
