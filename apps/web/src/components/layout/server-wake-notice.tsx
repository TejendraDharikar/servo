"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, House } from "lucide-react";
import { useServerStatus } from "@/hooks/use-server-status";

const TEXT = {
  waking: {
    title: "Waking things up…",
    body: "Servo was resting. This can take a minute; the page fills in by itself.",
  },
  down: {
    title: "Servo isn't answering right now",
    body: "We'll keep trying. You can also come back a little later.",
  },
  back: { title: "We're back", body: "Thanks for waiting." },
} as const;

/** A small card at the bottom of the screen while the API wakes up. */
export function ServerWakeNotice() {
  const status = useServerStatus();
  const queryClient = useQueryClient();

  // Anything that gave up in the meantime gets another go.
  useEffect(() => {
    if (status === "back") void queryClient.refetchQueries({ predicate: (query) => query.state.status === "error" });
  }, [status, queryClient]);

  const text = status === "awake" ? null : TEXT[status];
  return (
    // Always on the page, so screen readers announce what appears in it.
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4">
      {text && (
        <div className="wake-notice pointer-events-auto flex w-full max-w-md items-center gap-4 rounded-2xl border border-white/15 bg-[#1E1240] p-4 pr-5 text-white shadow-2xl shadow-[#1E1240]/40">
          <span
            aria-hidden
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              status === "back" ? "bg-emerald-500 text-white" : "wake-house bg-white/10 text-amber-200"
            }`}
          >
            {status === "back" ? <CheckCircle2 className="h-5 w-5" /> : <House className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <p className="font-heading text-base font-bold">{text.title}</p>
            <p className="text-sm text-white/75">{text.body}</p>
          </div>
        </div>
      )}
    </div>
  );
}
