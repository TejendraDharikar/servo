import type { BookingStatus } from "@servo/contracts";

/** Each status's colour, as a dot before the label; the dot pulses while it waits on someone. */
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
  const waiting = status === "PENDING";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${className}`}>
      <span aria-hidden className="relative flex h-1.5 w-1.5">
        {waiting && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />}
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
      </span>
      {label}
    </span>
  );
}
