"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HostingPageShell } from "../../../hosting-page-shell";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { ListingForm, listingToValues, toListingRequest } from "@/components/rentals/listing-form";
import { useMyListing, useUpdateListing } from "@/hooks/use-rentals";

export default function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <HostingPageShell title="Edit room">{() => <EditListing id={id} />}</HostingPageShell>;
}

function EditListing({ id }: { id: string }) {
  const router = useRouter();
  const listingQuery = useMyListing(id);
  const updateListing = useUpdateListing();

  if (listingQuery.isPending) return <CenteredSpinner />;
  if (listingQuery.isError) {
    return (
      <div>
        <p className="mb-4 text-sm text-brand-muted">This room doesn&apos;t exist or isn&apos;t yours.</p>
        <Link href="/hosting" className="text-sm font-semibold text-brand-primary hover:underline">
          Back to hosting
        </Link>
      </div>
    );
  }

  return (
    <ListingForm
      defaultValues={listingToValues(listingQuery.data)}
      submitLabel="Save changes"
      pending={updateListing.isPending}
      error={updateListing.error}
      onSubmit={async (values) => {
        await updateListing.mutateAsync({ id, ...toListingRequest(values) });
        router.push("/hosting");
      }}
    />
  );
}
