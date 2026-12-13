"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { HostingPageShell } from "../hosting-page-shell";
import { HostProfileForm } from "@/components/rentals/host-profile-form";
import { useSaveHostProfile } from "@/hooks/use-rentals";

export default function HostProfilePage() {
  const router = useRouter();
  const saveProfile = useSaveHostProfile();

  return (
    <HostingPageShell title="Host profile">
      {(profile) => (
        <HostProfileForm
          defaultValues={{ about: profile.about, phone: profile.phone }}
          submitLabel="Save profile"
          pending={saveProfile.isPending}
          error={saveProfile.error}
          onSubmit={async (values) => {
            await saveProfile.mutateAsync(values);
            router.push("/hosting");
          }}
          cancel={
            <Link
              href="/hosting"
              className="rounded-xl border border-zinc-200 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </Link>
          }
        />
      )}
    </HostingPageShell>
  );
}
