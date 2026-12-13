"use client";

import { useState } from "react";
import type { RentalAction, RentalDto } from "@servo/contracts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRentalAction } from "@/hooks/use-rentals";

const ACTION_UI: Record<RentalAction, { label: string; style: "primary" | "secondary" | "danger" }> = {
  accept: { label: "Accept", style: "primary" },
  start: { label: "Mark moved in", style: "primary" },
  end: { label: "End stay", style: "primary" },
  decline: { label: "Decline", style: "secondary" },
  cancel: { label: "Cancel stay", style: "danger" },
};

const BUTTON_STYLES = {
  primary: "bg-brand-primary text-white hover:bg-brand-primary-hover",
  secondary: "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
};

/** These can't be undone, so they ask first. */
const CONFIRM: Partial<Record<RentalAction, { title: string; body: string }>> = {
  accept: {
    title: "Accept this request?",
    body: "The renter will see the full address and your phone number, and these dates will be held for them.",
  },
  decline: { title: "Decline this request?", body: "The renter will see that you declined. This can't be undone." },
  cancel: { title: "Cancel this stay?", body: "The other side will see it as cancelled. This can't be undone." },
  end: { title: "End this stay?", body: "Do this once the renter has moved out." },
};

export function RentalActions({ rental, size = "md" }: { rental: RentalDto; size?: "sm" | "md" }) {
  const performAction = useRentalAction();
  const [confirming, setConfirming] = useState<RentalAction | null>(null);

  if (rental.allowedActions.length === 0) return null;

  const run = (action: RentalAction) =>
    performAction.mutate({ id: rental.id, action }, { onSettled: () => setConfirming(null) });

  const pendingAction = performAction.isPending ? performAction.variables?.action : undefined;
  const sizeClass = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  const confirmCopy = confirming ? CONFIRM[confirming] : undefined;
  const destructive = confirming === "decline" || confirming === "cancel";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {rental.allowedActions.map((action) => {
          const ui = ACTION_UI[action];
          return (
            <button
              key={action}
              type="button"
              disabled={performAction.isPending}
              onClick={() => (CONFIRM[action] ? setConfirming(action) : run(action))}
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

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmCopy?.title}</DialogTitle>
            <DialogDescription>{confirmCopy?.body}</DialogDescription>
          </DialogHeader>
          {performAction.error && (
            <p role="alert" className="text-sm text-red-700">
              {performAction.error.message}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={() => setConfirming(null)}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Go back
            </button>
            <button
              type="button"
              disabled={performAction.isPending}
              onClick={() => confirming && run(confirming)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                destructive ? "bg-red-600 hover:bg-red-700" : "bg-brand-primary hover:bg-brand-primary-hover"
              }`}
            >
              {performAction.isPending ? "Saving…" : confirming ? ACTION_UI[confirming].label : ""}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
