"use client";

import Link from "next/link";
import { AlarmClock, BedDouble, CalendarDays, ShieldExclamationPoint, Star } from "lucide-react";
import type { NotificationDto, NotificationKind } from "@servo/contracts";
import { formatAgo } from "@/lib/format";

const ICONS: Record<NotificationKind, typeof CalendarDays> = {
  BOOKING: CalendarDays,
  REVIEW: Star,
  STAY: BedDouble,
  REMINDER: AlarmClock,
  ACCOUNT: ShieldExclamationPoint,
};

interface NotificationItemProps {
  notification: NotificationDto;
  /** Called when it's opened: mark it read, close the panel. */
  onOpen: (notification: NotificationDto) => void;
}

/** One notification: what happened, when, and a link to it. Unread ones are tinted, with a dot. */
export function NotificationItem({ notification, onOpen }: NotificationItemProps) {
  const Icon = ICONS[notification.kind];
  const unread = !notification.readAt;
  return (
    <Link
      href={notification.link}
      onClick={() => onOpen(notification)}
      data-notification={notification.id}
      data-unread={unread || undefined}
      className={`flex gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-zinc-100 ${unread ? "bg-brand-lavender/40" : ""}`}
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-brand-primary ring-1 ring-zinc-200">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={`text-sm text-brand-text ${unread ? "font-semibold" : "font-medium"}`}>{notification.title}</span>
          {unread && (
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-primary">
              <span className="sr-only">Unread</span>
            </span>
          )}
        </span>
        {notification.body && <span className="text-xs leading-relaxed text-brand-muted line-clamp-2">{notification.body}</span>}
        <time dateTime={notification.createdAt} className="mt-0.5 block text-[12px] text-zinc-500">
          {formatAgo(notification.createdAt)}
        </time>
      </span>
    </Link>
  );
}
