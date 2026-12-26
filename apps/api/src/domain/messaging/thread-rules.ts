/** Days after a job is completed (or reported as a no-show), or a stay ends, that the two sides can still write. */
export const MESSAGES_OPEN_DAYS_AFTER = 14;

const DAY = 86_400_000;

export interface ThreadState {
  kind: "booking" | "stay";
  status: string;
  /** When the job was completed or reported as a no-show, or the stay ended, once it has. */
  finishedAt: Date | null;
  /** The other person deleted their account. */
  otherDeleted: boolean;
  now: Date;
}

const LIVE = { booking: ["PENDING", "ACCEPTED", "IN_PROGRESS"], stay: ["PENDING", "ACCEPTED", "ACTIVE"] };
const FINISHED: Record<ThreadState["kind"], readonly string[]> = { booking: ["COMPLETED", "NO_SHOW"], stay: ["ENDED"] };

/**
 * Why no new message can be sent, or null when one can. Open while the booking or stay is
 * live and for two weeks after it finishes (a no-show counts as finished, so the two sides can
 * sort it out); never after it was declined or cancelled.
 * Earlier messages always stay readable.
 */
export function threadClosedReason({ kind, status, finishedAt, otherDeleted, now }: ThreadState): string | null {
  const what = kind === "booking" ? "booking" : "stay";
  if (otherDeleted) return "The other person deleted their account, so they can't get messages.";
  if (LIVE[kind].includes(status)) return null;
  if (FINISHED[kind].includes(status)) {
    if (finishedAt && now.getTime() - finishedAt.getTime() <= MESSAGES_OPEN_DAYS_AFTER * DAY) return null;
    if (status === "NO_SHOW") return `Messages close ${MESSAGES_OPEN_DAYS_AFTER} days after a no-show is reported.`;
    return `Messages close ${MESSAGES_OPEN_DAYS_AFTER} days after a ${what} ${kind === "booking" ? "is completed" : "ends"}.`;
  }
  return `This ${what} was ${status === "CANCELLED" ? "cancelled" : "declined"}, so messages are closed.`;
}
