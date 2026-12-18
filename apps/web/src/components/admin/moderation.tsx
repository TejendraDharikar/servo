"use client";

import { useState } from "react";
import type { AdminActionDto, AdminActionType, ReportReason } from "@servo/contracts";
import { TextareaField } from "@/components/auth/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/format";

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  SCAM: "Scam",
  MISLEADING: "Misleading",
  UNSAFE: "Unsafe",
  DISCRIMINATION: "Discrimination",
  INAPPROPRIATE: "Inappropriate",
  OTHER: "Other",
};

const ACTION_LABEL: Record<AdminActionType, string> = {
  SUSPEND_ROOM: "Took the room down",
  RESTORE_ROOM: "Restored the room",
  DISMISS_REPORTS: "Dismissed reports",
  VERIFY_HOST: "Verified the host",
  UNVERIFY_HOST: "Removed verification",
  SUSPEND_HOST: "Suspended hosting",
  RESTORE_HOST: "Restored hosting",
  VERIFY_PROVIDER: "Verified the pro",
  UNVERIFY_PROVIDER: "Removed verification",
  CREATE_CATEGORY: "Added a category",
  UPDATE_CATEGORY: "Changed a category",
  HIDE_CATEGORY: "Hid a category",
  SHOW_CATEGORY: "Showed a category again",
  DELETE_CATEGORY: "Deleted a category",
  REORDER_CATEGORIES: "Reordered categories",
};

export function ModerationHistory({ items }: { items: AdminActionDto[] }) {
  if (items.length === 0) return <p className="text-sm text-brand-muted">No admin actions yet.</p>;
  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="border-l-2 border-zinc-200 pl-3">
          <p className="text-sm font-medium">
            {ACTION_LABEL[item.type]} <span className="font-normal text-brand-muted">by {item.adminName}</span>
          </p>
          <p className="text-xs text-brand-muted">{formatDateTime(item.createdAt)}</p>
          {item.note && <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">{item.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export interface ModerationOption<A extends string> {
  action: A;
  label: string;
  title: string;
  body: string;
  /** Needs a reason the host will see (suspensions); otherwise an optional internal note. */
  needsReason?: boolean;
  tone: "primary" | "secondary" | "danger";
}

const BUTTON = {
  primary: "bg-brand-primary text-white hover:bg-brand-primary-hover",
  secondary: "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
};

const REASON_MIN = 10;

/** A row of moderation buttons. Each one confirms in a dialog that takes a reason or a note. */
export function ModerationActions<A extends string>({
  options,
  run,
  isPending,
  error,
}: {
  options: ModerationOption<A>[];
  run: (action: A, text: string, done: () => void) => void;
  isPending: boolean;
  error: string | null;
}) {
  const [open, setOpen] = useState<ModerationOption<A> | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  if (options.length === 0) return null;

  const close = () => {
    setOpen(null);
    setText("");
    setProblem(null);
  };

  const confirm = () => {
    if (!open) return;
    if (open.needsReason && text.trim().length < REASON_MIN) {
      setProblem(`Tell the host why, in at least ${REASON_MIN} characters.`);
      return;
    }
    setProblem(null);
    run(open.action, text.trim(), close);
  };

  const shownError = problem ?? (open ? error : null);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.action}
            type="button"
            disabled={isPending}
            onClick={() => setOpen(option)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold shadow-2xs transition-colors disabled:opacity-50 ${BUTTON[option.tone]}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(next) => !next && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open?.title}</DialogTitle>
            <DialogDescription>{open?.body}</DialogDescription>
          </DialogHeader>
          <TextareaField
            id="moderation-text"
            label={open?.needsReason ? "Reason (the host will see this)" : "Note for the audit trail (optional)"}
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {shownError && (
            <p role="alert" className="text-sm text-red-700">
              {shownError}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Go back
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={confirm}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                open?.tone === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-brand-primary hover:bg-brand-primary-hover"
              }`}
            >
              {isPending ? "Saving…" : open?.label}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function StatusPill({ tone, children }: { tone: "red" | "amber" | "green" | "zinc"; children: React.ReactNode }) {
  const tones = {
    red: "bg-red-50 text-red-700",
    amber: "bg-amber-50 text-amber-800",
    green: "bg-emerald-50 text-emerald-700",
    zinc: "bg-zinc-100 text-zinc-600",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${tones[tone]}`}>{children}</span>;
}
