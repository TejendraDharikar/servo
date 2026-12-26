import { CANCELLATION_POLICY_INFO, type CancellationPolicy } from "@servo/contracts";

const TONE: Record<CancellationPolicy, string> = {
  FLEXIBLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  STANDARD: "bg-zinc-50 text-zinc-700 border-zinc-200",
  STRICT: "bg-amber-50 text-amber-800 border-amber-200",
};

/** "Flexible cancellation" and the like, with the policy's meaning on hover. */
export function PolicyTag({ policy }: { policy: CancellationPolicy | undefined }) {
  // A response from an older API (or one cached before policies existed) has none: show nothing.
  const info = policy ? CANCELLATION_POLICY_INFO[policy] : undefined;
  if (!policy || !info) return null;
  return (
    <span
      title={info.description}
      data-policy={policy}
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[12px] font-medium ${TONE[policy]}`}
    >
      {info.label} cancellation
    </span>
  );
}
