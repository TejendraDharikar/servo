"use client";

import { useState } from "react";
import { CalendarOff, Trash2 } from "lucide-react";
import type { DayHoursDto, MyAvailabilityDto } from "@servo/contracts";
import { Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { FormAlert, FormField } from "@/components/auth/form-field";
import { useAddTimeOff, useMyAvailability, useRemoveTimeOff, useSetWorkingHours } from "@/hooks/use-availability";
import { formatCalendarDay, minutesToTime, timeToMinutes, timeZoneLabel } from "@/lib/format";

/** Monday first, as most people plan their week. */
const WEEK = [
  { weekday: 1, name: "Monday" },
  { weekday: 2, name: "Tuesday" },
  { weekday: 3, name: "Wednesday" },
  { weekday: 4, name: "Thursday" },
  { weekday: 5, name: "Friday" },
  { weekday: 6, name: "Saturday" },
  { weekday: 0, name: "Sunday" },
];

export default function DashboardAvailabilityPage() {
  const query = useMyAvailability();
  return (
    <ProfileGate state={query}>
      {query.data && (
        <div className="space-y-6">
          {/* Remounts after a save, so the editor starts from what was stored. */}
          <WeeklyHours key={JSON.stringify(query.data.hours)} availability={query.data} />
          <TimeOff availability={query.data} />
        </div>
      )}
    </ProfileGate>
  );
}

interface DayRow {
  weekday: number;
  open: boolean;
  start: string;
  end: string;
}

function toRows(hours: DayHoursDto[]): DayRow[] {
  return WEEK.map(({ weekday }) => {
    const day = hours.find((h) => h.weekday === weekday);
    return {
      weekday,
      open: Boolean(day),
      start: minutesToTime(day?.startMinute ?? 8 * 60),
      end: minutesToTime(day?.endMinute ?? 20 * 60),
    };
  });
}

/** Problems with one day's times, or null. */
function rowProblem(row: DayRow): string | null {
  if (!row.open) return null;
  const start = timeToMinutes(row.start);
  const end = row.end === "00:00" ? 24 * 60 : timeToMinutes(row.end);
  if (start === null || end === null) return "Enter both times.";
  if (start % 15 || end % 15) return "Use the hour, quarter past, half past or quarter to.";
  if (end - start < 30) return "Finish at least 30 minutes after you start.";
  return null;
}

function WeeklyHours({ availability }: { availability: MyAvailabilityDto }) {
  const setHours = useSetWorkingHours();
  const [rows, setRows] = useState(() => toRows(availability.hours));
  const [saved, setSaved] = useState(false);
  const problems = rows.map(rowProblem);
  const update = (weekday: number, change: Partial<DayRow>) => {
    setSaved(false);
    setRows((current) => current.map((row) => (row.weekday === weekday ? { ...row, ...change } : row)));
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (problems.some(Boolean)) return;
    const hours = rows
      .filter((row) => row.open)
      .map((row) => ({
        weekday: row.weekday,
        startMinute: timeToMinutes(row.start)!,
        endMinute: row.end === "00:00" ? 24 * 60 : timeToMinutes(row.end)!,
      }));
    setHours.mutate({ hours }, { onSuccess: () => setSaved(true) });
  };

  return (
    <Panel title="Working hours">
      <p className="mb-5 text-sm text-brand-muted">
        Customers can only ask for times when the whole job fits inside these hours. Times are in{" "}
        {timeZoneLabel(availability.timeZone)} time.
      </p>
      {availability.usesDefaultHours && (
        <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          You&apos;re on the standard hours, 8:00 to 20:00 every day. Change them to match when you really work.
        </div>
      )}
      <form onSubmit={save} noValidate className="space-y-4">
        <FormAlert message={setHours.error?.message} />
        <FormAlert tone="success" message={saved ? "Working hours saved." : undefined} />
        <div className="divide-y divide-zinc-100">
          {WEEK.map(({ weekday, name }, index) => {
            const row = rows[index];
            const problem = problems[index];
            return (
              <div key={weekday} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <label className="flex w-36 items-center gap-2 text-sm font-medium text-brand-text">
                  <input
                    id={`hours-${weekday}-open`}
                    type="checkbox"
                    checked={row.open}
                    onChange={(event) => update(weekday, { open: event.target.checked })}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  {name}
                </label>
                {row.open ? (
                  <div className="flex items-center gap-2 text-sm">
                    <input
                      id={`hours-${weekday}-start`}
                      type="time"
                      step={900}
                      aria-label={`${name} start`}
                      value={row.start}
                      onChange={(event) => update(weekday, { start: event.target.value })}
                      className="rounded-md border border-input px-2 py-1.5"
                    />
                    <span className="text-brand-muted">to</span>
                    <input
                      id={`hours-${weekday}-end`}
                      type="time"
                      step={900}
                      aria-label={`${name} end`}
                      value={row.end}
                      onChange={(event) => update(weekday, { end: event.target.value })}
                      className="rounded-md border border-input px-2 py-1.5"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-brand-muted">Not working</span>
                )}
                {problem && <p className="w-full text-xs text-red-600">{problem}</p>}
              </div>
            );
          })}
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={setHours.isPending}
            className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {setHours.isPending ? "Saving…" : "Save hours"}
          </button>
        </div>
      </form>
    </Panel>
  );
}

function TimeOff({ availability }: { availability: MyAvailabilityDto }) {
  const addTimeOff = useAddTimeOff();
  const removeTimeOff = useRemoveTimeOff();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!startDate) {
      setMissing(true);
      return;
    }
    setMissing(false);
    addTimeOff.mutate(
      { startDate, endDate: endDate || startDate, note },
      {
        onSuccess: () => {
          setStartDate("");
          setEndDate("");
          setNote("");
        },
      },
    );
  };

  return (
    <Panel title="Time off">
      <p className="mb-5 text-sm text-brand-muted">
        Days you&apos;re away: no one can book you then. Jobs you&apos;ve already accepted stay booked, so you
        can&apos;t take those days off until they&apos;re cancelled.
      </p>

      {availability.timeOff.length > 0 ? (
        <ul className="mb-6 divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {availability.timeOff.map((period) => (
            <li key={period.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <CalendarOff className="h-4 w-4 shrink-0 text-brand-primary" />
                <div>
                  <p className="text-sm font-semibold text-brand-text">
                    {formatCalendarDay(period.startDate)}
                    {period.endDate !== period.startDate && ` – ${formatCalendarDay(period.endDate)}`}
                  </p>
                  {period.note && <p className="text-xs text-brand-muted">{period.note}</p>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeTimeOff.mutate(period.id)}
                disabled={removeTimeOff.isPending}
                aria-label={`Remove time off from ${formatCalendarDay(period.startDate)}`}
                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-50 hover:text-red-600 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-6 text-sm text-brand-muted">No time off coming up.</p>
      )}

      <form onSubmit={add} noValidate className="space-y-4">
        <FormAlert message={addTimeOff.error?.message ?? removeTimeOff.error?.message} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField
            id="timeoff-start"
            label="First day off"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            error={missing ? "Choose the first day." : undefined}
          />
          <FormField
            id="timeoff-end"
            label="Last day off"
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            hint="Leave empty for a single day."
          />
          <FormField
            id="timeoff-note"
            label="Note"
            placeholder="e.g. Family visit"
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            hint="Only you see this."
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={addTimeOff.isPending}
            className="rounded-xl border border-zinc-200 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            {addTimeOff.isPending ? "Adding…" : "Add time off"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
