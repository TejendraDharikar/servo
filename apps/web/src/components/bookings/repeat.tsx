"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert, RotateCcw } from "lucide-react";
import type { BookingDto, BookingSide, BookingStatus, RepeatEndReason } from "@servo/contracts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStopRepeating } from "@/hooks/use-bookings";

/** 1 -> "Every week", 2 -> "Every 2 weeks" */
export const repeatText = (everyWeeks: number) => (everyWeeks === 1 ? "Every week" : `Every ${everyWeeks} weeks`);

/** Jobs that are over, which a customer may want again. */
const FINISHED: readonly BookingStatus[] = ["COMPLETED", "CANCELLED", "REJECTED", "NO_SHOW"];

/** The booking form for the same service, filled in from this booking. */
export const bookAgainHref = (booking: Pick<BookingDto, "id" | "service">) =>
  `/services/${booking.service.id}/book?again=${booking.id}`;

export function canBookAgain(booking: Pick<BookingDto, "status">, viewer: BookingSide) {
  return viewer === "customer" && FINISHED.includes(booking.status);
}

/** "Book again", for the customer once a job is over. */
export function BookAgainLink({ booking, viewer, className = "" }: { booking: BookingDto; viewer: BookingSide; className?: string }) {
  if (!canBookAgain(booking, viewer)) return null;
  return (
    <Link
      href={bookAgainHref(booking)}
      data-book-again-link
      className={`inline-flex items-center gap-1.5 rounded-lg border border-brand-primary/20 bg-brand-lavender/40 px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-primary hover:text-white ${className}`}
    >
      <RotateCcw className="h-3.5 w-3.5" aria-hidden />
      Book again
    </Link>
  );
}

function endedText(reason: RepeatEndReason | null, booking: BookingDto, viewer: BookingSide): string {
  const name = (side: BookingSide) => (side === viewer ? "You" : side === "customer" ? booking.customer.name : booking.provider.name);
  switch (reason) {
    case "customer":
    case "provider":
      return `${name(reason)} stopped it.`;
    case "declined":
      return `${name("provider")} declined one of its requests.`;
    case "no-show":
      return "One of its jobs was reported as a no-show.";
    case "unavailable":
      return "The next time wasn't free.";
    case "service-gone":
      return "The service isn't offered any more.";
    case "account-deleted":
      return "An account was deleted.";
    default:
      return "";
  }
}

/** How the job repeats, with "Stop repeating" while it does. */
export function RepeatDetail({ booking, viewer }: { booking: BookingDto; viewer: BookingSide }) {
  const [open, setOpen] = useState(false);
  const stop = useStopRepeating();
  const repeat = booking.repeat;
  if (!repeat) return null;

  const close = () => {
    setOpen(false);
    stop.reset();
  };
  const other = viewer === "customer" ? booking.provider.name : booking.customer.name;

  if (!repeat.active) {
    return (
      <span data-repeat="stopped">
        Stopped repeating {repeatText(repeat.everyWeeks).toLowerCase()}.{" "}
        <span className="font-normal text-brand-muted">{endedText(repeat.endReason, booking, viewer)}</span>
      </span>
    );
  }

  return (
    <span data-repeat="active">
      {repeatText(repeat.everyWeeks)}
      <span className="block text-xs font-normal text-brand-muted">
        Each time one is done or cancelled, the next is requested for the same day and time.{" "}
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand-primary hover:underline">
          Stop repeating
        </button>
      </span>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stop repeating?</DialogTitle>
            <DialogDescription>
              No more requests will be made, and {other} will be told. Jobs already booked, including this one, stay as
              they are; you can still cancel them.
            </DialogDescription>
          </DialogHeader>
          {stop.error && (
            <p role="alert" className="flex items-start gap-1.5 text-sm text-red-700">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {stop.error.message}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Keep repeating
            </button>
            <button
              type="button"
              disabled={stop.isPending}
              onClick={() => stop.mutate(booking.id, { onSuccess: close })}
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {stop.isPending ? "Stopping…" : "Stop repeating"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </span>
  );
}
