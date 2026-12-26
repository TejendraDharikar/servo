"use client";

import { useState } from "react";
import type { BookingAction, BookingDto, BookingSide } from "@servo/contracts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBookingAction } from "@/hooks/use-bookings";

const ACTION_UI: Record<BookingAction, { label: string; style: "primary" | "secondary" | "danger" }> = {
  accept: { label: "Accept", style: "primary" },
  start: { label: "Start job", style: "primary" },
  complete: { label: "Mark completed", style: "primary" },
  reject: { label: "Decline", style: "secondary" },
  cancel: { label: "Cancel booking", style: "danger" },
  "no-show": { label: "Report a no-show", style: "danger" },
};

/** Actions that ask first, in a dialog. */
type ConfirmedAction = "reject" | "cancel" | "no-show";
const asksFirst = (action: BookingAction): action is ConfirmedAction =>
  action === "reject" || action === "cancel" || action === "no-show";

const BUTTON_STYLES = {
  primary: "bg-brand-primary text-white hover:bg-brand-primary-hover",
  secondary: "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
};

const REASON_MAX = 500;

/** What the cancel dialog says, depending on whether cancelling now is late. */
function cancelCopy(booking: BookingDto) {
  if (booking.cancelIsLate && booking.cancelPolicy) {
    return {
      title: "Cancel this late?",
      body: `It's less than ${booking.cancelPolicy.windowHours} hours before the job, so this counts as a late cancellation. Late cancellations are counted on your record. Say why: the other side will see it. This can't be undone.`,
      reasonLabel: "Why you're cancelling",
    };
  }
  return {
    title: "Cancel this booking?",
    body: "The other side will see it as cancelled, with your reason if you give one. This can't be undone.",
    reasonLabel: "Reason (optional)",
  };
}

/** What the dialog says for each action that asks first. */
function confirmCopy(action: ConfirmedAction, booking: BookingDto, viewer: BookingSide) {
  if (action === "cancel") return { ...cancelCopy(booking), field: "cancel-reason" };
  if (action === "no-show") {
    const them = viewer === "customer" ? booking.provider.name : booking.customer.name;
    return {
      title: "Report a no-show?",
      body: `Report that ${them} didn't turn up. This closes the booking and counts on their record for 12 months. ${them} is emailed and can dispute it, with their side shown next to yours.`,
      reasonLabel: "What happened (optional)",
      field: "no-show-note",
    };
  }
  return {
    title: "Decline this request?",
    body: "The customer will see that you declined. This can't be undone.",
    reasonLabel: null,
    field: null,
  };
}

interface BookingActionsProps {
  booking: BookingDto;
  /** Which side the signed-in user is on; the no-show dialog names the other side. */
  viewer: BookingSide;
  size?: "sm" | "md";
  /** Offered while cancelling, when the booking's time can still be changed instead. */
  onAskForNewTime?: () => void;
}

export function BookingActions({ booking, viewer, size = "md", onAskForNewTime }: BookingActionsProps) {
  const performAction = useBookingAction();
  const [confirming, setConfirming] = useState<ConfirmedAction | null>(null);
  const [reason, setReason] = useState("");

  if (booking.allowedActions.length === 0) return null;

  const close = () => {
    setConfirming(null);
    setReason("");
    performAction.reset();
  };
  const run = (action: BookingAction) =>
    performAction.mutate(
      { id: booking.id, action, ...(action !== "reject" && reason.trim() ? { reason: reason.trim() } : {}) },
      { onSuccess: () => (confirming ? close() : undefined) },
    );

  const pendingAction = performAction.isPending ? performAction.variables?.action : undefined;
  const sizeClass = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  const copy = confirming ? confirmCopy(confirming, booking, viewer) : null;
  const needsReason = confirming === "cancel" && booking.cancelIsLate && reason.trim() === "";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {booking.allowedActions.map((action) => {
          const ui = ACTION_UI[action];
          return (
            <button
              key={action}
              type="button"
              disabled={performAction.isPending}
              onClick={() => (asksFirst(action) ? setConfirming(action) : run(action))}
              className={`rounded-lg font-semibold shadow-2xs transition-colors disabled:opacity-50 ${sizeClass} ${BUTTON_STYLES[ui.style]}`}
            >
              {pendingAction === action ? "Saving…" : ui.label}
            </button>
          );
        })}
      </div>
      {performAction.error && !confirming && (
        <p role="alert" className="text-xs text-red-700">
          {performAction.error.message}
        </p>
      )}

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{copy?.title}</DialogTitle>
            <DialogDescription>{copy?.body}</DialogDescription>
          </DialogHeader>

          {copy?.field && (
            <div className="space-y-1.5">
              <label htmlFor={copy.field} className="block text-sm font-medium">
                {copy.reasonLabel}
              </label>
              <textarea
                id={copy.field}
                rows={3}
                maxLength={REASON_MAX}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="w-full rounded-md border border-zinc-200 px-3 py-2 text-base shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
              {confirming === "cancel" && booking.cancelIsLate && onAskForNewTime && (
                <p className="text-xs text-brand-muted">
                  Can&apos;t make it at this time?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      onAskForNewTime();
                    }}
                    className="font-semibold text-brand-primary hover:underline"
                  >
                    Ask for a new time instead
                  </button>
                </p>
              )}
            </div>
          )}

          {performAction.error && (
            <p role="alert" className="text-sm text-red-700">
              {performAction.error.message}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Keep it
            </button>
            <button
              type="button"
              disabled={performAction.isPending || needsReason}
              onClick={() => confirming && run(confirming)}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {performAction.isPending ? "Saving…" : confirming ? ACTION_UI[confirming].label : ""}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
