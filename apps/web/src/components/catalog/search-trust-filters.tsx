"use client";

import { BadgeCheck, CalendarClock, CalendarX2, X } from "lucide-react";
import {
  POLICY_OPTIONS,
  WHEN_OPTIONS,
  lastSearchDay,
  localDay,
  whenLabel,
  type PolicyChoice,
  type TrustFilterState,
} from "@/lib/search-filters";

interface TrustFiltersProps {
  value: TrustFilterState;
  onChange: (value: TrustFilterState) => void;
  /** Keeps ids unique when the sidebar and the mobile drawer are both on the page. */
  idPrefix: string;
  /** "sidebar" for the desktop panel, "drawer" for the mobile slide-over. */
  variant: "sidebar" | "drawer";
}

/** When they're free, how flexible their cancellation policy is, and whether they've been reliable. */
export function TrustFilters({ value, onChange, idPrefix, variant }: TrustFiltersProps) {
  const section = variant === "sidebar" ? "space-y-2.5 pt-4 border-t border-zinc-100" : "space-y-2 mb-5";
  const heading = "text-xs font-bold uppercase tracking-wider text-brand-muted block";
  const set = (patch: Partial<TrustFilterState>) => onChange({ ...value, ...patch });

  return (
    <>
      <fieldset className={section}>
        <legend className={`${heading} mb-2.5`}>Free to book</legend>
        <div className="grid grid-cols-2 gap-1.5">
          {WHEN_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={value.when === option.value}
              onClick={() =>
                set({ when: option.value, date: option.value === "date" ? value.date || localDay(0) : value.date })
              }
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium text-center transition-colors ${
                value.when === option.value
                  ? "bg-brand-primary text-white border-brand-primary"
                  : "bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {value.when === "date" && (
          <div className="pt-1">
            <label htmlFor={`${idPrefix}-search-date`} className="sr-only">
              Day
            </label>
            <input
              id={`${idPrefix}-search-date`}
              type="date"
              value={value.date}
              min={localDay(0)}
              max={lastSearchDay()}
              onChange={(e) => set({ date: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text focus:border-brand-primary focus:outline-none"
            />
          </div>
        )}
        <p className="text-[12px] text-brand-muted">Has a start time you can book in the next two weeks.</p>
      </fieldset>

      <div className={section}>
        <label htmlFor={`${idPrefix}-cancellation`} className={heading}>
          Cancellation policy
        </label>
        <select
          id={`${idPrefix}-cancellation`}
          value={value.policy}
          onChange={(e) => set({ policy: e.target.value as PolicyChoice })}
          className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text focus:border-brand-primary focus:outline-none"
        >
          {POLICY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className={section}>
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor={`${idPrefix}-reliable`}
            className="text-xs font-semibold text-brand-text cursor-pointer flex items-center gap-1.5"
          >
            <BadgeCheck className="h-4 w-4 text-brand-primary" />
            <span>Reliable pros only</span>
          </label>
          <input
            id={`${idPrefix}-reliable`}
            type="checkbox"
            checked={value.reliable}
            onChange={(e) => set({ reliable: e.target.checked })}
            className="h-4 w-4 rounded accent-brand-primary cursor-pointer"
          />
        </div>
        <p className="text-[12px] text-brand-muted">
          No late cancellations and no undisputed no-shows in the last 12 months.
        </p>
      </div>
    </>
  );
}

/** The shared filters' chips for the "Active Filters" bar. */
export function TrustFilterChips({ value, onChange }: Pick<TrustFiltersProps, "value" | "onChange">) {
  const when = whenLabel(value);
  const policy = POLICY_OPTIONS.find((o) => o.value === value.policy);
  return (
    <>
      {when && (
        <Chip label={when} icon={<CalendarClock className="h-3 w-3 text-zinc-400" />} onRemove={() => onChange({ ...value, when: "any", date: "" })} removeLabel="Remove free-to-book filter" />
      )}
      {value.policy !== "any" && policy && (
        <Chip label={`Cancellation: ${policy.label}`} icon={<CalendarX2 className="h-3 w-3 text-zinc-400" />} onRemove={() => onChange({ ...value, policy: "any" })} removeLabel="Remove cancellation policy filter" />
      )}
      {value.reliable && (
        <Chip label="Reliable pros" icon={<BadgeCheck className="h-3 w-3 text-zinc-400" />} onRemove={() => onChange({ ...value, reliable: false })} removeLabel="Remove reliable pros filter" />
      )}
    </>
  );
}

function Chip({ label, icon, onRemove, removeLabel }: { label: string; icon: React.ReactNode; onRemove: () => void; removeLabel: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
      {icon}
      {label}
      <button type="button" onClick={onRemove} aria-label={removeLabel}>
        <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
      </button>
    </span>
  );
}
