import { CalendarPlus } from "lucide-react";
import { publicApiUrl } from "@/lib/api-client";

/**
 * Downloads one accepted job or stay as a calendar file. A plain link, so phones open their
 * "add to calendar" sheet; the sign-in cookie goes with it.
 */
export function AddToCalendar({ kind, id }: { kind: "bookings" | "stays"; id: string }) {
  return (
    <a
      href={publicApiUrl(`/calendar/${kind}/${encodeURIComponent(id)}.ics`)}
      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
    >
      <CalendarPlus className="h-3.5 w-3.5" /> Add to calendar
    </a>
  );
}
