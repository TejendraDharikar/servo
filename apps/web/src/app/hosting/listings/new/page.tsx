"use client";

import { useRouter } from "next/navigation";
import { HostingPageShell } from "../../hosting-page-shell";
import { ListingForm, emptyListingValues, toListingRequest } from "@/components/rentals/listing-form";
import { useCreateListing } from "@/hooks/use-rentals";
import { todayLocal } from "@/lib/rentals";

export default function NewListingPage() {
  const router = useRouter();
  const createListing = useCreateListing();

  return (
    <HostingPageShell title="List a room">
      {() => (
        <ListingForm
          defaultValues={emptyListingValues(todayLocal())}
          submitLabel="Publish room"
          pending={createListing.isPending}
          error={createListing.error}
          onSubmit={async (values) => {
            const listing = await createListing.mutateAsync(toListingRequest(values));
            router.push(`/rooms/${listing.id}`);
          }}
        />
      )}
    </HostingPageShell>
  );
}
