"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Lock, MapPin, Phone, ScrollText, StickyNote, UserRound, Wallet } from "lucide-react";
import type { RentalDto } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { RentalActions } from "@/components/rentals/rental-actions";
import { AddToCalendar } from "@/components/calendar/add-to-calendar";
import { RentalStatusBadge } from "@/components/rentals/rental-status-badge";
import { StayGuidance } from "@/components/rentals/stay-guidance";
import { RenterReputation, StayReviews } from "@/components/rentals/stay-reviews";
import { MessageThread } from "@/components/messages/message-thread";
import { RemoteImage } from "@/components/ui/remote-image";
import { useRental } from "@/hooks/use-rentals";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { ApiError } from "@/lib/api-client";
import { formatDateTime, formatPrice } from "@/lib/format";
import { formatDay, perUnit, stayLength } from "@/lib/rentals";

export default function StayDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-3xl">
      <Suspense fallback={<CenteredSpinner />}>
        <StayDetail id={id} />
      </Suspense>
    </PageShell>
  );
}

/** One line explaining what happens next, from the viewer's side. */
function nextStepText(rental: RentalDto): string {
  const asHost = rental.viewerRole === "host";
  switch (rental.status) {
    case "PENDING":
      return asHost
        ? `${rental.renter.name} is waiting for you to accept or decline.`
        : `Waiting for ${rental.host.name} to answer.`;
    case "ACCEPTED":
      return asHost
        ? "Accepted. Mark the stay started when they move in."
        : `${rental.host.name} accepted. Contact them to arrange the move-in.`;
    case "ACTIVE":
      return asHost ? "They're staying now. End the stay when they move out." : "Enjoy your stay!";
    case "ENDED":
      return "This stay has ended.";
    case "DECLINED":
      return asHost ? "You declined this request." : `${rental.host.name} couldn't take this request.`;
    case "CANCELLED":
      return "This stay was cancelled.";
  }
}

function StayDetail({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const justCreated = searchParams.get("new") === "1";
  const { user, isLoading } = useRequireSignIn();
  const query = useRental(id, Boolean(user));

  if (isLoading || !user || query.isPending) return <CenteredSpinner />;

  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="py-16 text-center">
        <h1 className="mb-2 text-2xl font-extrabold">{missing ? "Stay not found" : "Couldn't load this stay"}</h1>
        <p className="mb-6 text-sm text-brand-muted">
          {missing ? "It doesn't exist or isn't one of yours." : query.error.message}
        </p>
        <Link href="/stays" className="font-semibold text-brand-primary hover:underline">
          Back to my stays
        </Link>
      </div>
    );
  }

  const rental = query.data;
  const asHost = rental.viewerRole === "host";
  const other = asHost ? rental.renter : rental.host;
  const backHref = asHost ? "/hosting" : "/stays";

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {asHost ? "Back to hosting" : "Back to my stays"}
      </Link>

      {justCreated && rental.status === "PENDING" && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"
        >
          <CheckCircle2 className="coin-spin mt-0.5 h-6 w-6 shrink-0 fill-emerald-600 text-emerald-50" />
          <p>
            <span className="font-semibold">Request sent.</span> {rental.host.name} will accept or decline it. You&apos;ll
            see the address and their phone number here once they accept.
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-5 border-b border-zinc-100 p-6 sm:flex-row">
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-zinc-100 sm:w-44">
            <RemoteImage src={rental.listing.photoUrl} alt={rental.listing.title} sizes="176px" className="object-cover" />
          </div>
          <div className="flex-1 space-y-2">
            <RentalStatusBadge status={rental.status} />
            <h1 className="text-2xl font-extrabold tracking-tight">
              <Link href={`/rooms/${rental.listing.id}`} className="hover:text-brand-primary">
                {rental.listing.title}
              </Link>
            </h1>
            <p className="text-sm text-brand-muted">{nextStepText(rental)}</p>
          </div>
          <div className="sm:text-right">
            <span className="block text-xs uppercase tracking-wider text-brand-muted">Total</span>
            <span className="text-2xl font-bold">{formatPrice(rental.total)}</span>
            <span className="block text-xs text-brand-muted">
              {formatPrice(rental.price)}
              {perUnit(rental.stayType)}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-5 p-6 text-sm sm:grid-cols-2">
          <Detail icon={CalendarDays} label="Dates">
            {formatDay(rental.startDate)} → {formatDay(rental.endDate)}
            <span className="block text-xs font-normal text-brand-muted">{stayLength(rental.stayType, rental.units)}</span>
            {(rental.status === "ACCEPTED" || rental.status === "ACTIVE") && rental.address && (
              <AddToCalendar kind="stays" id={rental.id} />
            )}
          </Detail>
          <Detail icon={MapPin} label="Where">
            {rental.address ?? (
              <>
                {rental.listing.area}
                <span className="mt-0.5 flex items-center gap-1 text-xs font-normal text-brand-muted">
                  <Lock className="h-3 w-3" /> Full address shared once accepted
                </span>
              </>
            )}
          </Detail>
          <Detail icon={UserRound} label={asHost ? "Renter" : "Host"}>
            {other.name}
          </Detail>
          <Detail icon={Phone} label="Phone">
            {other.phone ? (
              <a href={`tel:${other.phone}`} className="font-semibold text-brand-primary hover:underline">
                {other.phone}
              </a>
            ) : (
              <span className="text-xs font-normal text-brand-muted">
                {rental.status === "PENDING" ? "Shared once accepted" : "Not shared"}
              </span>
            )}
          </Detail>
          {rental.deposit !== null && rental.deposit > 0 && (
            <Detail icon={Wallet} label="Deposit">
              {formatPrice(rental.deposit)}
              <span className="block text-xs font-normal text-brand-muted">
                Paid to the host directly, not through Servo
              </span>
            </Detail>
          )}
          {rental.houseRules && (
            <div className="sm:col-span-2">
              <Detail icon={ScrollText} label="House rules">
                <span className="whitespace-pre-line font-normal">{rental.houseRules}</span>
              </Detail>
            </div>
          )}
          {rental.message && (
            <div className="sm:col-span-2">
              <Detail icon={StickyNote} label={asHost ? "Their message" : "Your message"}>
                <span className="whitespace-pre-line">{rental.message}</span>
              </Detail>
            </div>
          )}
        </dl>

        {rental.allowedActions.length > 0 && (
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-6">
            <RentalActions rental={rental} />
          </div>
        )}
      </div>

      <StayGuidance rental={rental} />

      {asHost && rental.renterReputation && (
        <RenterReputation name={rental.renter.name} reputation={rental.renterReputation} />
      )}

      <MessageThread kind="stay" id={rental.id} status={rental.status} otherName={other.name} />

      <StayReviews rental={rental} />

      <p className="text-xs text-brand-muted">Requested {formatDateTime(rental.createdAt)}</p>
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
      <div>
        <dt className="text-xs text-brand-muted">{label}</dt>
        <dd className="font-medium text-brand-text">{children}</dd>
      </div>
    </div>
  );
}
