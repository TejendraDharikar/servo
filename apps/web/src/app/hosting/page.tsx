"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Eye, EyeOff, KeyRound, Lock, MessageSquare, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import type { HostListingDto, HostProfileDto, RentalScope } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { BookingTabs } from "@/components/bookings/booking-list";
import { HostProfileForm } from "@/components/rentals/host-profile-form";
import { RentalList } from "@/components/rentals/rental-list";
import { RemoteImage } from "@/components/ui/remote-image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteListing, useHostProfile, useMyListings, useRentals, useSaveHostProfile, useUpdateListing } from "@/hooks/use-rentals";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { STAY_TYPE_LABEL, perUnit } from "@/lib/rentals";
import { AppBanner } from "@/components/visual/app-banner";
import { Diorama, RoomScene } from "@/components/visual/diorama";
import { EmptyScene } from "@/components/visual/empty-scene";
import { Scene } from "@/components/visual/scene";

export default function HostingPage() {
  return (
    <PageShell width="max-w-5xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Hosting />
      </Suspense>
    </PageShell>
  );
}

function Hosting() {
  const { user, isLoading } = useRequireSignIn();
  const profileQuery = useHostProfile(Boolean(user));

  if (isLoading || !user || profileQuery.isPending) return <CenteredSpinner />;
  if (profileQuery.isError) {
    return (
      <p role="alert" className="py-16 text-center text-sm text-red-700">
        {profileQuery.error.message}
      </p>
    );
  }
  if (!profileQuery.data) return <BecomeHost defaultPhone={user.phone ?? ""} />;
  return <HostDashboard profile={profileQuery.data} />;
}

const SAFEGUARDS = [
  { icon: Lock, text: "Your exact address and phone number stay private until you accept a request." },
  { icon: MessageSquare, text: "Renters introduce themselves when they ask. You decide who to accept." },
  { icon: KeyRound, text: "Accepted dates are held: Servo won't let two renters book the same nights." },
  { icon: ShieldCheck, text: "Hosting uses your existing account, so your history on Servo stays with you." },
];

function BecomeHost({ defaultPhone }: { defaultPhone: string }) {
  const saveProfile = useSaveHostProfile();
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_440px]">
      <div>
        <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Hosting</span>
        <h1 className="mb-3 text-3xl font-extrabold tracking-tight">Rent out your spare room</h1>
        <p className="mb-6 text-sm leading-relaxed text-brand-muted">
          Students, people starting a new job, people between homes: someone nearby needs a room for a month or a few
          nights. List yours on Servo with the same account you already use. No separate sign-up.
        </p>
        <ul className="space-y-3">
          {SAFEGUARDS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 text-sm">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Set up your host profile</h2>
        <HostProfileForm
          defaultValues={{ about: "", phone: defaultPhone }}
          submitLabel="Become a host"
          pending={saveProfile.isPending}
          error={saveProfile.error}
          onSubmit={(values) => saveProfile.mutateAsync(values)}
        />
      </div>
    </div>
  );
}

function HostDashboard({ profile }: { profile: HostProfileDto }) {
  const verified = profile.isVerified;
  const [scope, setScope] = useState<Exclude<RentalScope, "all">>("upcoming");
  const [page, setPage] = useState(1);
  const requests = useRentals({ as: "host", scope, page, limit: 10 });
  const listings = useMyListings();
  const pendingCount = listings.data?.reduce((sum, l) => sum + l.pendingRequests, 0) ?? 0;

  return (
    <div className="space-y-8">
      <AppBanner
        eyebrow="Hosting"
        title={
          <span className="flex items-center gap-2">
            Your rooms
            {verified && <BadgeCheck className="h-7 w-7 text-emerald-300" aria-label="Verified host" />}
          </span>
        }
        description={
          !verified &&
          !profile.suspendedAt && (
            <>
              Your rooms are live. Servo&apos;s team verifies hosts once they&apos;ve checked who they are; verified hosts
              get a badge.
            </>
          )
        }
        scene={
          <Diorama size="sm">
            <RoomScene />
          </Diorama>
        }
        aside={
          <div className="flex gap-2 lg:flex-col">
            <Link
              href="/hosting/listings/new"
              className="btn-shine inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-primary shadow-lg shadow-black/20 hover:bg-brand-lavender"
            >
              <Plus className="h-4 w-4" /> List a room
            </Link>
            <Link
              href="/hosting/profile"
              className="btn-shine inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
            >
              Host profile
            </Link>
          </div>
        }
      />

      {profile.suspendedAt && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">Your hosting is suspended</p>
          <p className="mt-1">{profile.suspensionReason}</p>
          <p className="mt-1 text-red-700">
            Your rooms are hidden from renters, and you can&apos;t list rooms or accept stays. Stays you already accepted
            aren&apos;t affected. Contact support if you think this is a mistake.
          </p>
        </div>
      )}

      <section aria-labelledby="requests-heading">
        <h2 id="requests-heading" className="mb-3 text-lg font-bold">
          Requests
        </h2>
        <BookingTabs
          tabs={[
            { value: "upcoming", label: "Open", count: pendingCount },
            { value: "past", label: "Past" },
          ]}
          value={scope}
          onChange={(next) => {
            setScope(next);
            setPage(1);
          }}
        />
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
          <RentalList
            query={requests}
            page={page}
            onPageChange={setPage}
            emptyMessage={
              scope === "upcoming"
                ? "No open requests. When someone asks for one of your rooms, it shows up here."
                : "Nothing here yet. Ended, declined and cancelled stays show up here."
            }
          />
        </div>
      </section>

      <section aria-labelledby="rooms-heading">
        <h2 id="rooms-heading" className="mb-3 text-lg font-bold">
          Listed rooms
        </h2>
        {listings.isPending ? (
          <CenteredSpinner />
        ) : listings.isError ? (
          <p role="alert" className="text-sm text-red-700">
            {listings.error.message}
          </p>
        ) : listings.data.length === 0 ? (
          <EmptyScene>
            You haven&apos;t listed a room yet.{" "}
            <Link href="/hosting/listings/new" className="font-semibold text-brand-primary hover:underline">
              List your first room
            </Link>
          </EmptyScene>
        ) : (
          <Scene as="ul" enter="tip" className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200/80 bg-white px-6 shadow-xs">
            {listings.data.map((listing) => (
              <ListingRow key={listing.id} listing={listing} />
            ))}
          </Scene>
        )}
      </section>
    </div>
  );
}

function ListingRow({ listing }: { listing: HostListingDto }) {
  const updateListing = useUpdateListing();
  const [deleting, setDeleting] = useState(false);

  return (
    <li className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-28">
        <RemoteImage src={listing.photoUrl} alt={listing.title} sizes="112px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/rooms/${listing.id}`} className="truncate font-semibold hover:text-brand-primary">
            {listing.title}
          </Link>
          {listing.takenDown ? (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[12px] font-semibold text-red-700">Taken down</span>
          ) : (
            <span
              className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                listing.isActive ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {listing.isActive ? "Live" : "Hidden"}
            </span>
          )}
          {listing.pendingRequests > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-800">
              {listing.pendingRequests} new {listing.pendingRequests === 1 ? "request" : "requests"}
            </span>
          )}
        </div>
        <p className="text-xs text-brand-muted">
          {STAY_TYPE_LABEL[listing.stayType]} · {formatPrice(listing.price)}
          {perUnit(listing.stayType)} · {listing.area}
        </p>
        {listing.takenDownReason && (
          <p className="text-xs text-red-700">Taken down by Servo: {listing.takenDownReason}</p>
        )}
        {updateListing.error && (
          <p role="alert" className="text-xs text-red-700">
            {updateListing.error.message}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <Link
          href={`/hosting/listings/${listing.id}/edit`}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Link>
        <button
          type="button"
          disabled={updateListing.isPending}
          onClick={() => updateListing.mutate({ id: listing.id, isActive: !listing.isActive })}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50"
        >
          {listing.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {listing.isActive ? "Hide" : "Show"}
        </button>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          aria-label={`Delete ${listing.title}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <DeleteListingDialog listing={listing} open={deleting} onClose={() => setDeleting(false)} />
    </li>
  );
}

function DeleteListingDialog({ listing, open, onClose }: { listing: HostListingDto; open: boolean; onClose: () => void }) {
  const deleteListing = useDeleteListing();
  const updateListing = useUpdateListing();

  // A room with requests can't be deleted (the API answers 409); offer to hide it instead.
  const hasRequests = deleteListing.error instanceof ApiError && deleteListing.error.status === 409;

  const close = () => {
    deleteListing.reset();
    updateListing.reset();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hasRequests ? "This room has requests" : "Delete this room?"}</DialogTitle>
          <DialogDescription>
            {hasRequests
              ? "Rooms with requests are kept so both sides keep their history. Hide it instead to stop new requests."
              : `"${listing.title}" will be removed permanently. To stop requests for now, hide it instead.`}
          </DialogDescription>
        </DialogHeader>

        {(deleteListing.error && !hasRequests) || updateListing.error ? (
          <p role="alert" className="text-sm text-red-700">
            {(updateListing.error ?? deleteListing.error)?.message}
          </p>
        ) : null}

        <DialogFooter>
          <button
            type="button"
            onClick={close}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
          >
            Cancel
          </button>
          {hasRequests ? (
            <button
              type="button"
              disabled={updateListing.isPending || !listing.isActive}
              onClick={() => updateListing.mutate({ id: listing.id, isActive: false }, { onSuccess: close })}
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {listing.isActive ? (updateListing.isPending ? "Saving…" : "Hide room") : "Already hidden"}
            </button>
          ) : (
            <button
              type="button"
              disabled={deleteListing.isPending}
              onClick={() => deleteListing.mutate(listing.id, { onSuccess: close })}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleteListing.isPending ? "Deleting…" : "Delete room"}
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
