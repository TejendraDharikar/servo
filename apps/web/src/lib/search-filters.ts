import { SEARCH_AVAILABILITY_DAYS, type CancellationPolicy, type SearchTrustFilters } from "@servo/contracts";

/** When the job should be: any time, or one of these spans of days. */
export type WhenChoice = "any" | "today" | "tomorrow" | "week" | "date";

export const WHEN_OPTIONS: { value: WhenChoice; label: string }[] = [
  { value: "any", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "week", label: "This week" },
  { value: "date", label: "Pick a date" },
];

/** "Any", or a policy and every more flexible one. */
export type PolicyChoice = "any" | Extract<CancellationPolicy, "FLEXIBLE" | "STANDARD">;

export const POLICY_OPTIONS: { value: PolicyChoice; label: string }[] = [
  { value: "any", label: "Any policy" },
  { value: "STANDARD", label: "Flexible or Standard" },
  { value: "FLEXIBLE", label: "Flexible only" },
];

/** The filters search pages share, as the page holds them. */
export type TrustFilterState = {
  when: WhenChoice;
  /** The picked day ("YYYY-MM-DD") when `when` is "date". */
  date: string;
  policy: PolicyChoice;
  reliable: boolean;
};

export const NO_TRUST_FILTERS: TrustFilterState = { when: "any", date: "", policy: "any", reliable: false };

export function hasTrustFilters(state: TrustFilterState): boolean {
  return whenRange(state) !== null || state.policy !== "any" || state.reliable;
}

/**
 * "YYYY-MM-DD" `offset` days from today on this device's calendar. The API reads days on the
 * app's calendar and leaves out any that have already passed there, so a device a time zone
 * behind it still gets an answer.
 */
export function localDay(offset = 0, now = new Date()): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

/** The last day a date can be picked for: search looks 14 days ahead, today included. */
export const lastSearchDay = (now = new Date()) => localDay(SEARCH_AVAILABILITY_DAYS - 1, now);

/** The days `state` asks for, or null for any time. */
export function whenRange(state: Pick<TrustFilterState, "when" | "date">, now = new Date()) {
  switch (state.when) {
    case "today":
      return { availableFrom: localDay(0, now), availableTo: localDay(0, now) };
    case "tomorrow":
      return { availableFrom: localDay(1, now), availableTo: localDay(1, now) };
    case "week":
      return { availableFrom: localDay(0, now), availableTo: localDay(6, now) };
    case "date":
      return isSearchableDay(state.date, now) ? { availableFrom: state.date, availableTo: state.date } : null;
    default:
      return null;
  }
}

function isSearchableDay(date: string, now: Date): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= localDay(0, now) && date <= lastSearchDay(now);
}

/** What to send the API for `state`. */
export function trustQuery(state: TrustFilterState): SearchTrustFilters {
  return {
    ...whenRange(state),
    cancellation: state.policy === "any" ? undefined : state.policy,
    reliable: state.reliable || undefined,
  };
}

/** A short name for the "when" filter, for its chip: "Free today", "Free Tue, Jun 2". */
export function whenLabel(state: TrustFilterState): string | null {
  const range = whenRange(state);
  if (!range) return null;
  if (state.when === "date") {
    const day = new Date(`${state.date}T00:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    return `Free ${day}`;
  }
  return `Free ${WHEN_OPTIONS.find((o) => o.value === state.when)?.label.toLowerCase()}`;
}

// ---------- In the page's address ----------

const WHEN_VALUES = new Set<string>(WHEN_OPTIONS.map((o) => o.value));

/** The shared filters a page's address asks for. A picked day already past is ignored. */
export function readTrustParams(params: URLSearchParams, now = new Date()): TrustFilterState {
  const when = params.get("when") ?? "";
  const date = params.get("date") ?? "";
  const policy = (params.get("cancellation") ?? "").toUpperCase();
  const state: TrustFilterState = {
    when: WHEN_VALUES.has(when) ? (when as WhenChoice) : "any",
    date,
    policy: policy === "FLEXIBLE" || policy === "STANDARD" ? policy : "any",
    reliable: params.get("reliable") === "1",
  };
  if (state.when === "date" && !isSearchableDay(date, now)) return { ...state, when: "any", date: "" };
  return state;
}

/** Address params for `state`; empty values are left out. */
export function trustParams(state: TrustFilterState): Record<string, string | undefined> {
  return {
    when: state.when === "any" ? undefined : state.when,
    date: state.when === "date" && state.date ? state.date : undefined,
    cancellation: state.policy === "any" ? undefined : state.policy.toLowerCase(),
    reliable: state.reliable ? "1" : undefined,
  };
}
