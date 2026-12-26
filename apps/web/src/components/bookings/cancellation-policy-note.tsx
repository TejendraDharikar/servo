import { CalendarX2 } from "lucide-react";
import { CANCELLATION_POLICY_INFO, type CancellationPolicy, type NoShowCountDto } from "@servo/contracts";

/** "Didn't turn up for 2 jobs in the last 12 months (1 disputed)"; null for none. */
export function noShowText({ total, disputed }: NoShowCountDto, noun = "job"): string | null {
  if (total === 0) return null;
  const jobs = total === 1 ? `1 ${noun}` : `${total} ${noun}s`;
  const note = disputed === 0 ? "" : disputed === total ? (total === 1 ? " (disputed)" : " (all disputed)") : ` (${disputed} disputed)`;
  return `Didn't turn up for ${jobs} in the last 12 months${note}`;
}

/**
 * A provider's cancellation policy in one line, for where customers choose whom to book.
 * With `lateCancellations` and `noShows`, also how many jobs the provider cancelled late or
 * didn't turn up for this past year.
 */
export function CancellationPolicyNote({
  policy,
  lateCancellations,
  noShows,
  className = "",
}: {
  policy: CancellationPolicy;
  lateCancellations?: number;
  noShows?: NoShowCountDto;
  className?: string;
}) {
  const missed = noShows ? noShowText(noShows) : null;
  const info = CANCELLATION_POLICY_INFO[policy];
  // A response from an older API has no policy: show nothing rather than break the page.
  if (!info) return null;
  return (
    <p className={`flex items-start gap-1.5 text-xs text-brand-muted ${className}`}>
      <CalendarX2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        <span className="font-semibold text-brand-text">{info.label} cancellation:</span> free until {info.hours} hours
        before the job.
        {lateCancellations !== undefined && lateCancellations > 0 && (
          <span className="block">
            Cancelled {lateCancellations === 1 ? "1 job" : `${lateCancellations} jobs`} late in the last 12 months.
          </span>
        )}
        {missed && <span className="block">{missed}.</span>}
      </span>
    </p>
  );
}

/**
 * For the provider: how many accepted jobs this customer cancelled late, and how many they
 * didn't turn up for, in the last 12 months. Nothing when there are none.
 */
export function CustomerRecord({ lateCancellations, noShows }: { lateCancellations: number | null; noShows: NoShowCountDto | null }) {
  const missed = noShows ? noShowText(noShows) : null;
  if (!lateCancellations && !missed) return null;
  return (
    <span className="mt-0.5 block text-xs font-normal text-amber-700">
      {lateCancellations ? (
        <span className="block">
          Cancelled {lateCancellations === 1 ? "1 accepted job" : `${lateCancellations} accepted jobs`} late in the last 12 months
        </span>
      ) : null}
      {missed && <span className="block">{missed}</span>}
    </span>
  );
}
