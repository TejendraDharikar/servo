"use client";

import { useState } from "react";
import { CircleAlert, UserX } from "lucide-react";
import type { BookingDto, BookingSide } from "@servo/contracts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDisputeNoShow } from "@/hooks/use-bookings";
import { formatDateTime } from "@/lib/format";

const NOTE_MAX = 500;

const nameOf = (booking: BookingDto, side: BookingSide) =>
  side === "customer" ? booking.customer.name : booking.provider.name;

/**
 * For an accepted job whose time has come: when either side can report that the other didn't
 * turn up. Shown from the start time until reporting closes.
 */
export function NoShowHint({ booking, viewer, now = new Date() }: { booking: BookingDto; viewer: BookingSide; now?: Date }) {
  const report = booking.noShowReport;
  if (!report || now.getTime() < new Date(booking.scheduledAt).getTime()) return null;
  if (now.getTime() > new Date(report.closesAt).getTime()) return null;
  const them = nameOf(booking, viewer === "customer" ? "provider" : "customer");
  const opens = new Date(report.opensAt);
  const text =
    now.getTime() < opens.getTime()
      ? `If ${them} doesn't turn up, you can report it from ${formatDateTime(report.opensAt)}.`
      : `If ${them} didn't turn up, you can report it until ${formatDateTime(report.closesAt)}.`;
  return (
    <span className="mt-1.5 flex items-start gap-1 text-xs font-normal text-brand-muted">
      <UserX className="mt-0.5 h-3 w-3 shrink-0" />
      {text}
    </span>
  );
}

/** The no-show report on a booking, any dispute, and the dispute button for the side reported. */
export function NoShowRecord({ booking, viewer }: { booking: BookingDto; viewer: BookingSide }) {
  const noShow = booking.noShow;
  if (!noShow) return null;
  const reporter = noShow.reportedBy === viewer ? "You" : nameOf(booking, noShow.reportedBy);
  const absentSide = noShow.reportedBy === "customer" ? "provider" : "customer";
  const absent = absentSide === viewer ? "you" : nameOf(booking, absentSide);
  const disputer = absentSide === viewer ? "You" : nameOf(booking, absentSide);

  return (
    <div className="space-y-2">
      <p>
        {reporter} reported on {formatDateTime(noShow.reportedAt)} that {absent} didn&apos;t turn up.
        {noShow.note && (
          <span className="block whitespace-pre-line font-normal text-brand-muted">&ldquo;{noShow.note}&rdquo;</span>
        )}
      </p>
      {noShow.disputedAt ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
          <span className="font-semibold">Disputed.</span> {disputer} disputed this on {formatDateTime(noShow.disputedAt)}:
          <span className="block whitespace-pre-line font-normal">&ldquo;{noShow.disputeNote}&rdquo;</span>
        </p>
      ) : booking.canDisputeNoShow ? (
        <DisputeButton booking={booking} reporter={nameOf(booking, noShow.reportedBy)} until={noShow.disputeClosesAt} />
      ) : null}
    </div>
  );
}

function DisputeButton({ booking, reporter, until }: { booking: BookingDto; reporter: string; until: string }) {
  const dispute = useDisputeNoShow();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");

  const close = () => {
    setOpen(false);
    setNote("");
    dispute.reset();
  };

  return (
    <>
      <p className="text-xs font-normal text-brand-muted">
        Not what happened? You can dispute it until {formatDateTime(until)}.{" "}
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand-primary hover:underline">
          Dispute this report
        </button>
      </p>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dispute this report?</DialogTitle>
            <DialogDescription>
              Say what happened. {reporter} will see it, and the report shows as disputed on the booking and in the
              counts others see. You can only dispute once.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor="dispute-note" className="block text-sm font-medium">
              What happened
            </label>
            <textarea
              id="dispute-note"
              rows={3}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="w-full rounded-md border border-zinc-200 px-3 py-2 text-base shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
          </div>
          {dispute.error && (
            <p role="alert" className="flex items-start gap-1.5 text-sm text-red-700">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {dispute.error.message}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Never mind
            </button>
            <button
              type="button"
              disabled={dispute.isPending || note.trim() === ""}
              onClick={() => dispute.mutate({ id: booking.id, note: note.trim() }, { onSuccess: close })}
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {dispute.isPending ? "Sending…" : "Send dispute"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
