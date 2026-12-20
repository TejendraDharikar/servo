"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CalendarClock, History } from "lucide-react";
import type { BookingDto, BookingSide, TimeChangeAction } from "@servo/contracts";
import { FormAlert, FormField } from "@/components/auth/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SlotPicker, localDay } from "@/components/bookings/slot-picker";
import { useBookingAvailability, useChangeBookingTime, useDecideTimeChange } from "@/hooks/use-bookings";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";

const otherName = (booking: BookingDto, viewer: BookingSide) =>
  viewer === "customer" ? booking.provider.name : booking.customer.name;

/** The customer of a request the provider hasn't accepted yet changes its time directly. */
const movesAtOnce = (booking: BookingDto, viewer: BookingSide) => viewer === "customer" && booking.status === "PENDING";

const ANSWER_UI: Record<TimeChangeAction, { label: string; style: string }> = {
  accept: { label: "Accept new time", style: "bg-brand-primary text-white hover:bg-brand-primary-hover" },
  decline: { label: "Decline", style: "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50" },
  withdraw: { label: "Withdraw request", style: "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50" },
};

/** The open request for a new time, with what the viewer can do about it. */
export function TimeChangeRequest({ booking, viewer }: { booking: BookingDto; viewer: BookingSide }) {
  const decide = useDecideTimeChange();
  const change = booking.timeChange;
  if (!change) return null;

  const mine = change.proposedBy === viewer;
  const them = otherName(booking, viewer);
  const pending = decide.isPending ? decide.variables?.action : undefined;

  return (
    <div role="status" className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
      <p className="flex items-start gap-2">
        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {mine ? (
            <>
              You asked to move this to <strong>{formatDateTime(change.toAt)}</strong>. It keeps its current time until{" "}
              {them} accepts.
            </>
          ) : (
            <>
              {them} asked to move this to <strong>{formatDateTime(change.toAt)}</strong>.{" "}
              {booking.status === "PENDING"
                ? "Accepting it also confirms the booking."
                : "It keeps its current time unless you accept."}
            </>
          )}
        </span>
      </p>
      {!mine && !change.stillPossible && (
        <p className="text-xs">That time is too close now. Decline it, then ask for another time if you need one.</p>
      )}
      {booking.timeChangeActions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {booking.timeChangeActions.map((action) => (
            <button
              key={action}
              type="button"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: booking.id, action })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 ${ANSWER_UI[action].style}`}
            >
              {pending === action ? "Saving…" : ANSWER_UI[action].label}
            </button>
          ))}
        </div>
      )}
      {decide.error && (
        <p role="alert" className="text-xs text-red-700">
          {decide.error.message}
        </p>
      )}
    </div>
  );
}

const newTimeSchema = z.object({
  date: z.string().min(1, "Choose a date."),
  slot: z.string().min(1, "Choose a start time."),
});

type NewTimeValues = z.infer<typeof newTimeSchema>;

/**
 * A button that opens a date and time picker for a new time, when the viewer may ask for one.
 * `open` and `onOpenChange` let something else open it too (cancelling offers it instead).
 */
export function ChangeTimeButton({
  booking,
  viewer,
  open: controlledOpen,
  onOpenChange,
}: {
  booking: BookingDto;
  viewer: BookingSide;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  if (!booking.canChangeTime) return null;
  const direct = movesAtOnce(booking, viewer);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50"
      >
        {direct ? "Change time" : "Ask for a new time"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          {/* Mounted only while open, so the picker starts empty each time. */}
          {open && <NewTimeForm booking={booking} viewer={viewer} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function NewTimeForm({ booking, viewer, onDone }: { booking: BookingDto; viewer: BookingSide; onDone: () => void }) {
  const changeTime = useChangeBookingTime();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<NewTimeValues>({ resolver: zodResolver(newTimeSchema), defaultValues: { date: "", slot: "" } });
  const date = useWatch({ control, name: "date" });
  const slot = useWatch({ control, name: "slot" });
  const availability = useBookingAvailability(booking.id, date);

  const direct = movesAtOnce(booking, viewer);
  const them = otherName(booking, viewer);
  const replacesMine = booking.timeChange?.proposedBy === viewer;

  const onSubmit = handleSubmit((values) =>
    changeTime.mutate(
      { id: booking.id, scheduledAt: values.slot },
      {
        onSuccess: onDone,
        onError: (error) => {
          // The time was taken meanwhile, or no longer fits: show fresh times.
          if (error instanceof ApiError && (error.status === 409 || error.status === 400)) {
            setValue("slot", "");
            setError("slot", { type: "server", message: error.message });
            void availability.refetch();
          }
        },
      },
    ),
  );
  const slotError = errors.slot?.message;
  const formError = changeTime.error && changeTime.error.message !== slotError ? changeTime.error.message : undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle>{direct ? "Change the time" : "Ask for a new time"}</DialogTitle>
        <DialogDescription>
          {direct
            ? `${them} hasn't confirmed yet, so your request moves to the new time straight away.`
            : `${them} will be asked to accept it. Until then, the booking keeps its time: ${formatDateTime(booking.scheduledAt)}.`}
          {replacesMine && " This replaces the new time you asked for before."}
        </DialogDescription>
      </DialogHeader>

      <FormAlert message={formError} />

      <FormField
        id="new-date"
        label="Date"
        type="date"
        min={localDay()}
        max={localDay(365)}
        error={errors.date?.message}
        {...register("date", { onChange: () => setValue("slot", "") })}
      />

      <SlotPicker
        date={date}
        providerName={booking.provider.name}
        ownDiary={viewer === "provider"}
        query={availability}
        error={slotError}
        selected={slot}
        register={register("slot")}
      />

      <DialogFooter>
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
        >
          Keep the current time
        </button>
        <button
          type="submit"
          disabled={changeTime.isPending}
          className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {changeTime.isPending ? "Saving…" : direct ? "Change time" : "Send request"}
        </button>
      </DialogFooter>
    </form>
  );
}

/** Earlier times the booking was moved from, oldest first. */
export function BookingMoves({ booking, viewer }: { booking: BookingDto; viewer: BookingSide }) {
  if (booking.moves.length === 0) return null;
  return (
    <ul className="mt-1.5 space-y-0.5 text-xs text-brand-muted">
      {booking.moves.map((move) => (
        <li key={move.at} className="flex items-center gap-1">
          <History className="h-3 w-3 shrink-0" />
          Moved from {formatDateTime(move.from)}
          {move.by === viewer ? " at your request" : ` at ${otherName(booking, viewer)}'s request`}
        </li>
      ))}
    </ul>
  );
}

/** A short label for lists: there's a new time to answer, or one the viewer is waiting on. */
export function TimeChangeBadge({ booking }: { booking: BookingDto }) {
  if (!booking.timeChange) return null;
  const toAnswer = booking.timeChangeActions.includes("decline");
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        toAnswer ? "bg-amber-100 text-amber-800" : "bg-zinc-100 text-zinc-600"
      }`}
    >
      <CalendarClock className="h-3 w-3" />
      {toAnswer ? "New time to answer" : "New time asked"}
    </span>
  );
}
