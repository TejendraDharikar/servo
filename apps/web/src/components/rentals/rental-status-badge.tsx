import type { RentalStatus } from "@servo/contracts";

const STYLES: Record<RentalStatus, { label: string; className: string }> = {
  PENDING: { label: "Awaiting host", className: "bg-amber-50 text-amber-800 border-amber-200" },
  ACCEPTED: { label: "Accepted", className: "bg-sky-50 text-sky-800 border-sky-200" },
  ACTIVE: { label: "Staying now", className: "bg-brand-lavender text-brand-primary border-brand-lavender-border" },
  ENDED: { label: "Ended", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  DECLINED: { label: "Declined", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  CANCELLED: { label: "Cancelled", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
};

export function RentalStatusBadge({ status }: { status: RentalStatus }) {
  const { label, className } = STYLES[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${className}`}>
      {label}
    </span>
  );
}
