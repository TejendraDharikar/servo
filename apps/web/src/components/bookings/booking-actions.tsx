"use client";

import { useState } from "react";
import type { BookingAction, BookingDto } from "@servo/contracts";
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
};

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

interface BookingActionsProps {
  booking: BookingDto;
  size?: "sm" | "md";
  /** Offered while cancelling, when the booking's time can still be changed instead. */
  onAskForNewTime?: () => void;
}

export function BookingActions({ booking, size = "md", onAskForNewTime }: BookingActionsProps) {
  const performAction = useBookingAction();
  const [confirming, setConfirming] = useState<"reject" | "cancel" | null>(null);
  const [reason, setReason] = useState("");

  if (booking.allowedActions.length === 0) return null;

  const close = () => {
    setConfirming(null);
    setReason("");
    performAction.reset();
  };
  const run = (action: BookingAction) =>
    performAction.mutate(
      { id: booking.id, action, ...(action === "cancel" && reason.trim() ? { reason: reason.trim() } : {}) },
      { onSuccess: () => (confirming ? close() : undefined) },
    );

  const pendingAction = performAction.isPending ? performAction.variables?.action : undefined;
  const sizeClass = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  const cancel = cancelCopy(booking);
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
              onClick={() => (action === "reject" || action === "cancel" ? setConfirming(action) : run(action))}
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
            <DialogTitle>{confirming === "cancel" ? cancel.title : "Decline this request?"}</DialogTitle>
            <DialogDescription>
              {confirming === "cancel"
                ? cancel.body
                : "The customer will see that you declined. This can't be undone."}
            </DialogDescription>
          </DialogHeader>

          {confirming === "cancel" && (
            <div className="space-y-1.5">
              <label htmlFor="cancel-reason" className="block text-sm font-medium">
                {cancel.reasonLabel}
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                maxLength={REASON_MAX}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="w-full rounded-md border border-zinc-200 px-3 py-2 text-base shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
              {booking.cancelIsLate && onAskForNewTime && (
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
