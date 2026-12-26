import type { BookingStatus } from "@servo/contracts";

const STYLES: Record<BookingStatus, { label: string; className: string }> = {
  PENDING: { label: "Awaiting response", className: "bg-amber-50 text-amber-800 border-amber-200" },
  ACCEPTED: { label: "Confirmed", className: "bg-sky-50 text-sky-800 border-sky-200" },
  IN_PROGRESS: { label: "In progress", className: "bg-brand-lavender text-brand-primary border-brand-lavender-border" },
  COMPLETED: { label: "Completed", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Declined", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  CANCELLED: { label: "Cancelled", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  NO_SHOW: { label: "No-show", className: "bg-amber-50 text-amber-800 border-amber-200" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { label, className } = STYLES[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${className}`}>
      {label}
    </span>
  );
}
