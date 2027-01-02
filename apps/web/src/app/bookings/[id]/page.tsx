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
import { BookScene, DoneScene } from "@/components/home/step-scenes";
import { Diorama } from "@/components/visual/diorama";

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-4xl">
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

/** Where the job is, as a small 3D scene: a day picked, a day confirmed, the van there, the job done. */
function StatusScene({ status }: { status: BookingStatus }) {
  const scene = {
    PENDING: <BookScene ticked={false} />,
    ACCEPTED: <BookScene />,
    IN_PROGRESS: <DoneScene done={false} />,
    COMPLETED: <DoneScene />,
    REJECTED: null,
    CANCELLED: null,
    NO_SHOW: null,
  }[status];
  return (
    scene && (
      <div className="-my-3 shrink-0 self-center">
        <Diorama size="sm">{scene}</Diorama>
      </div>
    )
  );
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
          <CheckCircle2 className="coin-spin mt-0.5 h-6 w-6 shrink-0 fill-emerald-600 text-emerald-50" />
          <p>
            <span className="font-semibold">Request sent.</span> {booking.provider.name} will confirm or decline it.
          </p>
        </div>
      )}

      <TimeChangeRequest booking={booking} viewer={viewer} />

      <div className="overflow-hidden rounded-[1.75rem] border border-zinc-200/70 bg-white shadow-lg shadow-brand-primary/5">
        {/* The service's photo as a cover, with the status, name and price over it. */}
        <div className="relative h-72 bg-[#1E1240] sm:h-64">
          <RemoteImage
            src={booking.service.imageUrl}
            alt={booking.service.name}
            priority
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#1E1240]/95 via-[#1E1240]/40 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 sm:p-7">
            <div className="min-w-0 space-y-2">
              <BookingStatusBadge status={booking.status} />
              <h1 className="text-3xl leading-tight text-white sm:text-4xl">{booking.service.name}</h1>
            </div>
            <div className="rounded-2xl border border-white/25 bg-white/15 px-3.5 py-1.5 text-white backdrop-blur-md sm:px-4 sm:py-2">
              <span className="block text-[11px] tracking-wider text-white/70 uppercase">Price</span>
              <span className="font-heading text-xl font-bold sm:text-2xl">{formatPrice(booking.price)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-4">
          <StatusScene status={booking.status} />
          <p className="flex-1 text-sm text-brand-muted">{nextStepText(booking.status, viewer, booking)}</p>
          <BookAgainLink booking={booking} viewer={viewer} />
        </div>

        <dl className="grid grid-cols-1 gap-5 p-5 text-sm sm:grid-cols-2 sm:p-7">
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
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-lavender text-brand-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <dt className="text-xs text-brand-muted">{label}</dt>
        <dd className="font-medium text-brand-text">{children}</dd>
      </div>
    </div>
  );
}
