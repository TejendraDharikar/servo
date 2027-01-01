"use client";

import { useMemo, useState } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CANCELLATION_POLICY_INFO, type CancellationPolicy } from "@servo/contracts";
import Link from "next/link";
import { CheckCircle2, ExternalLink, MapPin, Scale, ShieldCheck, Wind, type LucideIcon } from "lucide-react";
import { FormSection, PageHeading, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { FormAlert, FormField, TextareaField } from "@/components/auth/form-field";
import { InitialsFallback, RemoteImage } from "@/components/ui/remote-image";
import { Neighborhood } from "@/components/visual/neighborhood";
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
const POLICY_ICONS: Record<CancellationPolicy, LucideIcon> = { FLEXIBLE: Wind, STANDARD: Scale, STRICT: ShieldCheck };
const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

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
      {profile && values && <ProfileForm id={profile.id} name={profile.name} values={values} />}
    </ProfileGate>
  );
}

function ProfileForm({ id, name, values }: { id: string; name: string; values: ProfileValues }) {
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

  const photo = isHttpUrl(avatar.field.value ?? "") ? avatar.field.value : "";
  const [profession, location, bio] = useWatch({ control, name: ["profession", "location", "bio"] });

  return (
    <div>
      <PageHeading title="Your public profile" description="What customers see when they find you. The preview updates as you type." />

      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        <ProfilePreview
          id={id}
          name={name}
          photo={photo}
          profession={profession ?? ""}
          location={location ?? ""}
        />

        <FormAlert message={updateProfile.error?.message} />
        <FormAlert
          tone="success"
          message={updateProfile.isSuccess && !isDirty ? "Profile saved." : undefined}
        />

        <FormSection step={1} title="Photo and headline" description="A friendly face and a clear trade build trust.">
          <PhotoInput
            id="avatarUrl"
            label="Profile photo"
            shape="square"
            value={photo}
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
        </FormSection>

        <FormSection step={2} title="Your story" description="Experience, certifications and how you work.">
          <TextareaField
            id="bio"
            label="About you"
            rows={5}
            placeholder="Experience, certifications, what customers can expect…"
            hint={`${bio?.length ?? 0} / 2000 characters`}
            error={errors.bio?.message}
            {...register("bio")}
          />
        </FormSection>

        <FormSection step={3} title="Cancellation policy" description="Shown when customers book.">
          <fieldset aria-describedby="cancellation-policy-hint">
            <legend className="sr-only">Cancellation policy</legend>
            <p id="cancellation-policy-hint" className="mb-4 text-xs text-brand-muted">
              Cancelling an accepted job later than this, by them or by you, needs a reason and counts as a late
              cancellation. Bookings keep the policy they were made under.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {POLICIES.map((policy) => {
                const info = CANCELLATION_POLICY_INFO[policy];
                const Icon = POLICY_ICONS[policy];
                return (
                  <label
                    key={policy}
                    className="group lift relative cursor-pointer rounded-2xl border border-zinc-200 bg-white p-4 text-sm transition-colors hover:border-brand-primary/50 has-[:checked]:border-brand-primary has-[:checked]:bg-gradient-to-br has-[:checked]:from-brand-lavender has-[:checked]:to-white has-[:checked]:shadow-lg has-[:checked]:shadow-brand-primary/15 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                  >
                    <input type="radio" value={policy} className="sr-only" {...register("cancellationPolicy")} />
                    <CheckCircle2
                      aria-hidden
                      className="absolute top-3 right-3 h-5 w-5 scale-50 text-brand-primary opacity-0 transition-all group-has-[:checked]:scale-100 group-has-[:checked]:opacity-100"
                    />
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-lavender text-brand-primary transition-colors group-has-[:checked]:bg-brand-primary group-has-[:checked]:text-white">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="block font-heading text-base font-bold text-brand-text">{info.label}</span>
                    <span className="mb-2 block font-heading text-2xl font-bold tracking-tight text-brand-primary">
                      {info.hours} h
                    </span>
                    <span className="block text-xs text-brand-muted">{info.description}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </FormSection>

        {/* Stays in view while the form scrolls. */}
        <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-2xl border border-white bg-white/85 p-3 pl-5 shadow-xl shadow-brand-primary/10 backdrop-blur">
          <span className="text-xs text-brand-muted" aria-live="polite">
            {isDirty ? "You have unsaved changes." : "All changes saved."}
          </span>
          <button
            type="submit"
            disabled={updateProfile.isPending || uploading || !isDirty}
            className="btn-brand px-5 py-2.5 text-sm"
          >
            {updateProfile.isPending ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** A small copy of the top of the public profile, drawn from what's in the form. */
function ProfilePreview({
  id,
  name,
  photo,
  profession,
  location,
}: {
  id: string;
  name: string;
  photo: string;
  profession: string;
  location: string;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200/70 bg-white shadow-[0_24px_48px_-32px_rgb(96_65_165/0.45)]">
      <div aria-hidden className="relative h-24 overflow-hidden bg-[#1E1240]">
        <Neighborhood time="night" />
        <span className="absolute top-3 right-4 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white/85 backdrop-blur">
          Preview
        </span>
      </div>
      <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-7">
        <div className="relative -mt-10 h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-zinc-100 shadow-lg shadow-brand-primary/20">
          <RemoteImage
            src={photo || null}
            alt=""
            sizes="80px"
            className="object-cover"
            fallback={<InitialsFallback name={name} className="text-xl" />}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-xl font-bold tracking-tight text-brand-text">{name}</p>
          <p className="truncate text-sm font-semibold text-brand-primary">
            {profession.trim() || <span className="font-normal text-zinc-400 italic">Your profession</span>}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-brand-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
            {location.trim() || <span className="text-zinc-400 italic">Your service area</span>}
          </p>
        </div>
        <Link
          href={`/providers/${id}`}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-brand-lavender-border hover:bg-brand-lavender hover:text-brand-primary sm:self-auto"
        >
          See the live page
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
