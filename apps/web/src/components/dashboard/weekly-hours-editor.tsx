"use client";

import { X } from "lucide-react";
import type { DayHoursDto } from "@servo/contracts";
import { minutesToTime, timeToMinutes } from "@/lib/format";

/** Monday first, as most people plan their week. */
export const WEEK = [
  { weekday: 1, name: "Monday" },
  { weekday: 2, name: "Tuesday" },
  { weekday: 3, name: "Wednesday" },
  { weekday: 4, name: "Thursday" },
  { weekday: 5, name: "Friday" },
  { weekday: 6, name: "Saturday" },
  { weekday: 0, name: "Sunday" },
];

export interface Window {
  start: string;
  end: string;
}

export interface DayRow {
  weekday: number;
  open: boolean;
  /** Earliest first; more than one means breaks in between. */
  windows: Window[];
}

/** Working windows a day can have (the API's limit). */
const MAX_WINDOWS = 4;
const DAY_END = 24 * 60;

const endMinutes = (time: string) => (time === "00:00" ? DAY_END : timeToMinutes(time));
const endTime = (minutes: number) => (minutes >= DAY_END ? "00:00" : minutesToTime(minutes));

/** Hours -> one row per day, Monday first. Closed days start from `fallback` when opened. */
export function toRows(hours: DayHoursDto[], fallback: Window = { start: "08:00", end: "20:00" }): DayRow[] {
  return WEEK.map(({ weekday }) => {
    const windows = hours
      .filter((h) => h.weekday === weekday)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map((h) => ({ start: minutesToTime(h.startMinute), end: endTime(h.endMinute) }));
    return {
      weekday,
      open: windows.length > 0,
      windows: windows.length > 0 ? windows : [{ ...fallback }],
    };
  });
}

/** Problems with one day's times, or null. */
export function rowProblem(row: DayRow): string | null {
  if (!row.open) return null;
  const parsed = row.windows.map((w) => ({ start: timeToMinutes(w.start), end: endMinutes(w.end) }));
  for (const { start, end } of parsed) {
    if (start === null || end === null) return "Enter both times.";
    if (start % 15 || end % 15) return "Use the hour, quarter past, half past or quarter to.";
    if (end - start < 30) return "Each stretch has to last at least 30 minutes.";
  }
  const sorted = [...parsed].sort((a, b) => a.start! - b.start!);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start! < sorted[i - 1].end!) return "Two stretches overlap. Leave a gap for the break.";
  }
  return null;
}

/**
 * Splits the day's last stretch around a one-hour break in its middle, e.g. 8:00–20:00 becomes
 * 8:00–13:00 and 14:00–20:00. Returns null when it's too short to split.
 */
function withBreak(windows: Window[]): Window[] | null {
  const last = windows.at(-1)!;
  const start = timeToMinutes(last.start);
  const end = endMinutes(last.end);
  if (start === null || end === null || end - start < 120) return null;
  const centred = Math.floor(((start + end) / 2 - 30) / 60) * 60;
  const breakStart = Math.max(start + 30, Math.min(end - 90, centred));
  return [
    ...windows.slice(0, -1),
    { start: last.start, end: minutesToTime(breakStart) },
    { start: minutesToTime(breakStart + 60), end: last.end },
  ];
}

/** Open days' stretches -> the hours the API takes. Check rowProblem first. */
export function rowsToHours(rows: DayRow[]): DayHoursDto[] {
  return rows
    .filter((row) => row.open)
    .flatMap((row) =>
      row.windows.map((w) => ({
        weekday: row.weekday,
        startMinute: timeToMinutes(w.start)!,
        endMinute: endMinutes(w.end)!,
      })),
    );
}

interface WeeklyHoursEditorProps {
  rows: DayRow[];
  onChange: (rows: DayRow[]) => void;
  /** Starts the inputs' ids, e.g. "hours" gives hours-1-open and hours-1-0-start. */
  idPrefix?: string;
  /** Shown for a day that isn't ticked. */
  closedLabel?: string;
}

/** A week of days, Monday first: each ticked or not, with one or more stretches and breaks between. */
export function WeeklyHoursEditor({ rows, onChange, idPrefix = "hours", closedLabel = "Not working" }: WeeklyHoursEditorProps) {
  const problems = rows.map(rowProblem);
  const update = (weekday: number, change: (row: DayRow) => Partial<DayRow>) =>
    onChange(rows.map((row) => (row.weekday === weekday ? { ...row, ...change(row) } : row)));
  const setWindow = (weekday: number, index: number, change: Partial<Window>) =>
    update(weekday, (row) => ({ windows: row.windows.map((w, i) => (i === index ? { ...w, ...change } : w)) }));

  return (
    <div className="divide-y divide-zinc-100">
      {WEEK.map(({ weekday, name }, index) => {
        const row = rows[index];
        const problem = problems[index];
        const split = row.windows.length < MAX_WINDOWS ? withBreak(row.windows) : null;
        return (
          <div key={weekday} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
            <label className="flex w-36 items-center gap-2 pt-1.5 text-sm font-medium text-brand-text">
              <input
                id={`${idPrefix}-${weekday}-open`}
                type="checkbox"
                checked={row.open}
                onChange={(event) => update(weekday, () => ({ open: event.target.checked }))}
                className="h-4 w-4 accent-brand-primary"
              />
              {name}
            </label>
            {row.open ? (
              <div className="space-y-2">
                {row.windows.map((window, i) => {
                  const label = row.windows.length > 1 ? `${name}, stretch ${i + 1},` : name;
                  return (
                    <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                      {i > 0 && <span className="w-full text-xs text-brand-muted">Break, then</span>}
                      <input
                        id={`${idPrefix}-${weekday}-${i}-start`}
                        type="time"
                        step={900}
                        aria-label={`${label} start`}
                        value={window.start}
                        onChange={(event) => setWindow(weekday, i, { start: event.target.value })}
                        className="rounded-md border border-input px-2 py-1.5"
                      />
                      <span className="text-brand-muted">to</span>
                      <input
                        id={`${idPrefix}-${weekday}-${i}-end`}
                        type="time"
                        step={900}
                        aria-label={`${label} end`}
                        value={window.end}
                        onChange={(event) => setWindow(weekday, i, { end: event.target.value })}
                        className="rounded-md border border-input px-2 py-1.5"
                      />
                      {row.windows.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${label.replace(/,$/, "")}`}
                          onClick={() => update(weekday, (r) => ({ windows: r.windows.filter((_, j) => j !== i) }))}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {split && (
                  <button
                    type="button"
                    onClick={() => update(weekday, () => ({ windows: split }))}
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    + Add a break
                  </button>
                )}
              </div>
            ) : (
              <span className="pt-1.5 text-sm text-brand-muted">{closedLabel}</span>
            )}
            {problem && <p className="w-full text-xs text-red-600">{problem}</p>}
          </div>
        );
      })}
    </div>
  );
}
