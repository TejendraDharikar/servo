"use client";

import { Loader2 } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { ServiceAvailabilityDto } from "@servo/contracts";
import { formatCalendarDay, formatClockTime, timeZoneLabel } from "@/lib/format";

/** "YYYY-MM-DD", `days` from today in the visitor's time zone (for the date input's range). */
export function localDay(days = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

type DayMessage = (provider: string, day: string) => string;

const DAY_MESSAGES: Record<Exclude<ServiceAvailabilityDto["status"], "open">, DayMessage> = {
  past: () => "That day has passed. Choose another date.",
  away: (provider) => `${provider} is away that day. Choose another date.`,
  closed: (provider, day) => `${provider} doesn't take jobs on ${day}s. Choose another date.`,
  full: (provider) => `${provider} has no free time left that day. Choose another date.`,
};

/** The same, for the provider choosing a time in their own diary. */
const OWN_DAY_MESSAGES: Record<Exclude<ServiceAvailabilityDto["status"], "open">, DayMessage> = {
  past: DAY_MESSAGES.past,
  away: () => "You're away that day. Choose another date.",
  closed: (_provider, day) => `You don't take this job on ${day}s. Choose another date.`,
  full: () => "You have no free time left that day. Choose another date.",
};

/** Start times as radio buttons, so the form (and keyboards) treat them as one choice. */
export function SlotPicker({
  date,
  providerName,
  ownDiary = false,
  query,
  error,
  selected,
  register,
}: {
  date: string;
  providerName: string;
  /** The provider is choosing: word the messages for them. */
  ownDiary?: boolean;
  query: UseQueryResult<ServiceAvailabilityDto, Error>;
  error?: string;
  selected: string;
  register: UseFormRegisterReturn<"slot">;
}) {
  const data = query.data;
  const visitorZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const end = (start: string) =>
    data ? new Date(new Date(start).getTime() + data.durationMinutes * 60_000).toISOString() : start;

  let body: React.ReactNode;
  if (!date) {
    body = (
      <p className="text-sm text-brand-muted">
        {ownDiary ? "Choose a date to see your free times." : `Choose a date to see the times ${providerName} is free.`}
      </p>
    );
  } else if (query.isPending) {
    body = <Loader2 className="h-5 w-5 animate-spin text-brand-primary" aria-label="Loading times" />;
  } else if (query.isError) {
    body = <p className="text-sm text-red-600">{query.error.message}</p>;
  } else if (data && data.status !== "open") {
    const weekday = formatCalendarDay(data.date, { weekday: "long", month: undefined, day: undefined });
    const messages = ownDiary ? OWN_DAY_MESSAGES : DAY_MESSAGES;
    body = <p className="text-sm text-brand-muted">{messages[data.status](providerName, weekday)}</p>;
  } else if (data) {
    body = (
      <>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {data.slots.map((start) => (
            <label
              key={start}
              className="cursor-pointer rounded-lg border border-zinc-200 px-2 py-2 text-center text-sm font-medium text-zinc-700 transition-colors hover:border-brand-primary has-[:checked]:border-brand-primary has-[:checked]:bg-brand-lavender has-[:checked]:text-brand-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input type="radio" value={start} className="sr-only" {...register} />
              {formatClockTime(start, data.timeZone)}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-brand-muted">
          {selected
            ? `${formatClockTime(selected, data.timeZone)} – ${formatClockTime(end(selected), data.timeZone)}, `
            : ""}
          {visitorZone === data.timeZone ? "your local time." : `${timeZoneLabel(data.timeZone)} time.`}
        </p>
      </>
    );
  }

  return (
    <fieldset aria-describedby={error ? "slot-error" : undefined}>
      <legend className="mb-2 block text-sm font-medium leading-none">Start time</legend>
      {body}
      {error && (
        <p id="slot-error" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
