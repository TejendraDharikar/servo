"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, CalendarX2, CheckCircle2, MapPin, Phone, Repeat, StickyNote, UserRound, UserX } from "lucide-react";
import type { BookingDto, BookingStatus } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { BookingActions } from "@/components/bookings/booking-actions";
import { BookingMoves, ChangeTimeButton, TimeChangeRequest } from "@/components/bookings/booking-time-change";
import { CustomerRecord } from "@/components/bookings/cancellation-policy-note";
import { NoShowHint, NoShowRecord } from "@/components/bookings/no-show";
import { BookAgainLink, RepeatDetail } from "@/components/bookings/repeat";
import { AddToCalendar } from "@/components/calendar/add-to-calendar";
import { BookingStatusBadge } from "@/components/bookings/booking-status-badge";
import { ReviewForm } from "@/components/reviews/review-form";
import { BookingReview } from "@/components/reviews/booking-review";
import { MessageThread } from "@/components/messages/message-thread";
import { RemoteImage } from "@/components/ui/remote-image";
import { useBooking } from "@/hooks/use-bookings";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { ApiError } from "@/lib/api-client";
import { formatDateTime, formatDuration, formatPrice } from "@/lib/format";

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-3xl">
      <Suspense fallback={<CenteredSpinner />}>
        <BookingDetail id={id} />
      </Suspense>
    </PageShell>
  );
}

/** One line explaining what happens next, from the viewer's side. */
function nextStepText(status: BookingStatus, viewer: "customer" | "provider", booking: BookingDto): string {
  const them = viewer === "customer" ? booking.provider.name : booking.customer.name;
  switch (status) {
    case "PENDING":
      return viewer === "customer"
        ? `Waiting for ${them} to confirm.`
        : `${them} is waiting for you to accept or decline.`;
    case "ACCEPTED":
      return viewer === "customer" ? `${them} confirmed. See you then!` : "Confirmed. Start the job when you arrive.";
    case "IN_PROGRESS":
      return viewer === "customer" ? `${them} is working on it.` : "Mark the job completed when you're done.";
    case "COMPLETED":
      return "This job is done.";
    case "REJECTED":
      return viewer === "customer" ? `${them} couldn't take this booking.` : "You declined this request.";
    case "CANCELLED":
      return "This booking was cancelled.";
    case "NO_SHOW":
      return booking.noShow?.reportedBy === viewer
        ? `You reported that ${them} didn't turn up.`
        : `${them} reported that you didn't turn up.`;
  }
}

function BookingDetail({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const justCreated = searchParams.get("new") === "1";
  const { user, isLoading } = useRequireSignIn();
  const query = useBooking(id, Boolean(user));
  const [changingTime, setChangingTime] = useState(false);

  if (isLoading || !user || query.isPending) return <CenteredSpinner />;

  const viewer = user.role === "PROVIDER" ? "provider" : "customer";
  const backHref = viewer === "provider" ? "/dashboard/bookings" : "/bookings";

  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="py-16 text-center">
        <h1 className="mb-2 text-2xl font-extrabold">{missing ? "Booking not found" : "Couldn't load this booking"}</h1>
        <p className="mb-6 text-sm text-brand-muted">
          {missing ? "It doesn't exist or isn't one of yours." : query.error.message}
        </p>
        <Link href={backHref} className="font-semibold text-brand-primary hover:underline">
          Back to bookings
        </Link>
      </div>
    );
  }

  const booking = query.data;

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to bookings
      </Link>

      {justCreated && booking.status === "PENDING" && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            <span className="font-semibold">Request sent.</span> {booking.provider.name} will confirm or decline it.
          </p>
        </div>
      )}

      <TimeChangeRequest booking={booking} viewer={viewer} />

      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-5 border-b border-zinc-100 p-6 sm:flex-row">
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-zinc-100 sm:w-44">
            <RemoteImage src={booking.service.imageUrl} alt={booking.service.name} sizes="176px" className="object-cover" />
          </div>
          <div className="flex-1 space-y-2">
            <BookingStatusBadge status={booking.status} />
            <h1 className="text-2xl font-extrabold tracking-tight">{booking.service.name}</h1>
            <p className="text-sm text-brand-muted">{nextStepText(booking.status, viewer, booking)}</p>
            <BookAgainLink booking={booking} viewer={viewer} />
          </div>
          <div className="sm:text-right">
            <span className="block text-xs uppercase tracking-wider text-brand-muted">Price</span>
            <span className="text-2xl font-bold">{formatPrice(booking.price)}</span>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-5 p-6 text-sm sm:grid-cols-2">
          <Detail icon={CalendarDays} label="When">
            {formatDateTime(booking.scheduledAt)}
            <span className="block text-xs text-brand-muted">Takes about {formatDuration(booking.durationMinutes)}</span>
            <BookingMoves booking={booking} viewer={viewer} />
            <CancelPolicyLine booking={booking} />
            <NoShowHint booking={booking} viewer={viewer} />
            {(booking.status === "ACCEPTED" || booking.status === "IN_PROGRESS") && <AddToCalendar kind="bookings" id={booking.id} />}
          </Detail>
          <Detail icon={MapPin} label="Where">
            {booking.address}
          </Detail>
          {booking.repeat && (
            <Detail icon={Repeat} label="Repeats">
              <RepeatDetail booking={booking} viewer={viewer} />
            </Detail>
          )}
          {viewer === "customer" ? (
            <Detail icon={UserRound} label="Provider">
              <Link href={`/providers/${booking.provider.id}`} className="font-semibold text-brand-primary hover:underline">
                {booking.provider.name}
              </Link>
            </Detail>
          ) : (
            <Detail icon={UserRound} label="Customer">
              {booking.customer.name}
              <CustomerRecord lateCancellations={booking.customerLateCancellations} noShows={booking.customerNoShows} />
            </Detail>
          )}
          {viewer === "provider" && booking.customer.phone && (
            <Detail icon={Phone} label="Phone">
              <a href={`tel:${booking.customer.phone}`} className="font-semibold text-brand-primary hover:underline">
                {booking.customer.phone}
              </a>
            </Detail>
          )}
          {booking.cancellation && (
            <div className="sm:col-span-2">
              <Detail icon={CalendarX2} label="Cancelled">
                {booking.cancellation.by === viewer
                  ? "You"
                  : booking.cancellation.by === "customer"
                    ? booking.customer.name
                    : booking.provider.name}{" "}
                cancelled it on {formatDateTime(booking.cancellation.at)}
                {booking.cancellation.late && " (a late cancellation)"}.
                {booking.cancellation.reason && (
                  <span className="block whitespace-pre-line font-normal text-brand-muted">
                    &ldquo;{booking.cancellation.reason}&rdquo;
                  </span>
                )}
              </Detail>
            </div>
          )}
          {booking.noShow && (
            <div className="sm:col-span-2">
              <Detail icon={UserX} label="No-show">
                <NoShowRecord booking={booking} viewer={viewer} />
              </Detail>
            </div>
          )}
          {booking.details && (
            <div className="sm:col-span-2">
              <Detail icon={StickyNote} label="Details">
                <span className="whitespace-pre-line">{booking.details}</span>
              </Detail>
            </div>
          )}
        </dl>

        {(booking.allowedActions.length > 0 || booking.canChangeTime) && (
          <div className="flex flex-wrap items-start gap-2 border-t border-zinc-100 bg-zinc-50/60 p-6">
            <BookingActions
              booking={booking}
              viewer={viewer}
              onAskForNewTime={booking.canChangeTime ? () => setChangingTime(true) : undefined}
            />
            <ChangeTimeButton booking={booking} viewer={viewer} open={changingTime} onOpenChange={setChangingTime} />
          </div>
        )}
      </div>

      <MessageThread
        kind="booking"
        id={booking.id}
        status={booking.status}
        otherName={viewer === "customer" ? booking.provider.name : booking.customer.name}
      />

      {booking.review ? (
        <section
          id="review"
          className="scroll-mt-24 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs"
          aria-labelledby="review-heading"
        >
          <BookingReview booking={{ ...booking, review: booking.review }} viewer={viewer} />
        </section>
      ) : (
        booking.canReview && (
          <section
            id="review"
            className="scroll-mt-24 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs"
            aria-labelledby="review-heading"
          >
            <ReviewForm bookingId={booking.id} providerName={booking.provider.name} />
          </section>
        )
      )}

      <p className="text-xs text-brand-muted">Requested {formatDateTime(booking.createdAt)}</p>
    </div>
  );
}

/** Until when cancelling is free, while the booking can still be cancelled. */
function CancelPolicyLine({ booking }: { booking: BookingDto }) {
  if (!booking.cancelPolicy || !booking.allowedActions.includes("cancel")) return null;
  let text: string;
  if (booking.status === "PENDING") {
    text = `Once accepted, free cancellation until ${formatDateTime(booking.cancelPolicy.freeUntil)}.`;
  } else if (booking.cancelIsLate) {
    text = `Cancelling now counts as late (less than ${booking.cancelPolicy.windowHours} hours before the job).`;
  } else {
    text = `Free cancellation until ${formatDateTime(booking.cancelPolicy.freeUntil)}.`;
  }
  return (
    <span className="mt-1.5 flex items-start gap-1 text-xs font-normal text-brand-muted">
      <CalendarX2 className="mt-0.5 h-3 w-3 shrink-0" />
      {text}
    </span>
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
