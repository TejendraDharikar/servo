import { CalendarX2 } from "lucide-react";
import { CANCELLATION_POLICY_INFO, type CancellationPolicy } from "@servo/contracts";

/**
 * A provider's cancellation policy in one line, for where customers choose whom to book.
 * With `lateCancellations`, also how many jobs the provider cancelled late this past year.
 */
export function CancellationPolicyNote({
  policy,
  lateCancellations,
  className = "",
}: {
  policy: CancellationPolicy;
  lateCancellations?: number;
  className?: string;
}) {
  const info = CANCELLATION_POLICY_INFO[policy];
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
      </span>
    </p>
  );
}

/** For the provider: how many accepted jobs this customer cancelled late in the last 12 months. */
export function CustomerLateCancellations({ count }: { count: number | null }) {
  if (!count) return null;
  return (
    <span className="mt-0.5 block text-xs font-normal text-amber-700">
      Cancelled {count === 1 ? "1 accepted job" : `${count} accepted jobs`} late in the last 12 months
    </span>
  );
}
