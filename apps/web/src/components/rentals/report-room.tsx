"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag } from "lucide-react";
import type { ReportReason } from "@servo/contracts";
import { TextareaField } from "@/components/auth/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useReportRoom } from "@/hooks/use-rentals";
import { ApiError } from "@/lib/api-client";

const REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "SCAM", label: "It looks like a scam", hint: "Asks for money before a viewing, fake room, odd payment methods" },
  { value: "MISLEADING", label: "It's misleading", hint: "Photos, price or details don't match the room" },
  { value: "UNSAFE", label: "It feels unsafe", hint: "The place or the host made you feel at risk" },
  { value: "DISCRIMINATION", label: "Discrimination", hint: "Turns people away because of who they are" },
  { value: "INAPPROPRIATE", label: "Offensive or inappropriate", hint: "Text or photos that don't belong on Servo" },
  { value: "OTHER", label: "Something else", hint: "Tell us below" },
];

const DETAILS_MAX = 1000;

interface ReportRoomProps {
  roomId: string;
  signedIn: boolean;
  alreadyReported: boolean;
}

/** "Report this room" on a room page, for anyone but its host. */
export function ReportRoom({ roomId, signedIn, alreadyReported }: ReportRoomProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const reportRoom = useReportRoom(roomId);

  const linkClass = "inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-red-700";

  if (alreadyReported) {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs text-brand-muted" role="status">
        <Flag className="h-3.5 w-3.5" /> You reported this room. Thanks, we&apos;ll look into it.
      </p>
    );
  }
  if (!signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={linkClass}>
        <Flag className="h-3.5 w-3.5" /> Sign in to report this room
      </Link>
    );
  }

  const close = () => {
    setOpen(false);
    setProblem(null);
    reportRoom.reset();
  };

  const submit = () => {
    const text = details.trim();
    if (!reason) return setProblem("Choose a reason.");
    if (reason === "OTHER" && text.length < 10) return setProblem("Tell us what's wrong (at least 10 characters).");
    setProblem(null);
    reportRoom.mutate({ reason, details: text || null }, { onSuccess: close });
  };

  // Already reported (e.g. in another tab): treat it as done.
  const conflict = reportRoom.error instanceof ApiError && reportRoom.error.status === 409;
  const error = problem ?? (conflict ? null : reportRoom.error?.message);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={linkClass}>
        <Flag className="h-3.5 w-3.5" /> Report this room
      </button>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this room</DialogTitle>
            <DialogDescription>
              The host won&apos;t see who reported it. If you&apos;re in danger, contact the local emergency number first.
            </DialogDescription>
          </DialogHeader>

          {conflict ? (
            <p className="text-sm text-brand-muted">You&apos;ve already reported this room. We&apos;ll look into it.</p>
          ) : (
            <div className="space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-medium">What&apos;s wrong?</legend>
                <div className="space-y-1.5">
                  {REASONS.map((r) => (
                    <label
                      key={r.value}
                      className="flex cursor-pointer gap-3 rounded-lg border border-zinc-200 px-3 py-2 has-[:checked]:border-brand-primary has-[:checked]:bg-brand-lavender/40"
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={r.value}
                        checked={reason === r.value}
                        onChange={() => setReason(r.value)}
                        className="mt-1 accent-brand-primary"
                      />
                      <span>
                        <span className="block text-sm font-medium">{r.label}</span>
                        <span className="block text-xs text-brand-muted">{r.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <TextareaField
                id="report-details"
                label={reason === "OTHER" ? "Details" : "Details (optional)"}
                rows={3}
                maxLength={DETAILS_MAX}
                placeholder="What happened? Anything that helps us check it."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              {conflict ? "Close" : "Cancel"}
            </button>
            {!conflict && (
              <button
                type="button"
                disabled={reportRoom.isPending}
                onClick={submit}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {reportRoom.isPending ? "Sending…" : "Send report"}
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
