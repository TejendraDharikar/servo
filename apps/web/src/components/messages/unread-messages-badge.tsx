"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useUnreadMessages, type ThreadKind } from "@/hooks/use-messages";

/** "2 new messages", linking straight to the thread; nothing when all are read. */
export function UnreadMessagesBadge({ kind, id }: { kind: ThreadKind; id: string }) {
  const { data } = useUnreadMessages();
  const count = data?.[kind === "booking" ? "bookings" : "stays"][id] ?? 0;
  if (!count) return null;
  return (
    <Link
      href={`/${kind === "booking" ? "bookings" : "stays"}/${id}#messages`}
      className="inline-flex items-center gap-1 rounded-full bg-brand-primary px-2.5 py-0.5 text-xs font-semibold text-white hover:bg-brand-primary-hover"
    >
      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
      {count} new {count === 1 ? "message" : "messages"}
    </Link>
  );
}
