"use client";

import { useState } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { Bell, CheckCheck } from "lucide-react";
import type { NotificationDto } from "@servo/contracts";
import { NotificationItem } from "@/components/notifications/notification-item";
import { useCurrentUser } from "@/hooks/use-auth";
import { useMarkNotificationsRead, useRecentNotifications, useUnreadNotifications } from "@/hooks/use-notifications";

/** The bell in the header: how many notifications are unread, and the newest ones when clicked. */
export function NotificationBell() {
  const { data: user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const unread = useUnreadNotifications(Boolean(user)).data?.unread ?? 0;
  const recent = useRecentNotifications(Boolean(user) && open);
  const markRead = useMarkNotificationsRead();

  if (!user) return null;

  const openOne = (notification: NotificationDto) => {
    if (!notification.readAt) markRead.mutate({ ids: [notification.id] });
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        data-notification-bell
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative inline-flex items-center rounded-lg p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span
            data-unread-count
            aria-hidden
            className="absolute -right-0.5 -top-0.5 inline-flex min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-4.5 text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup className="w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-zinc-200 bg-white shadow-xl outline-none">
            <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
              <Popover.Title className="text-sm font-bold text-brand-text">Notifications</Popover.Title>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate({ all: true })}
                  disabled={markRead.isPending}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline disabled:opacity-60"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                  Mark all as read
                </button>
              )}
            </div>
            <div className="max-h-[min(28rem,70vh)] overflow-y-auto p-1.5">
              {recent.isPending ? (
                <p className="px-3 py-6 text-center text-sm text-brand-muted">Loading…</p>
              ) : recent.isError ? (
                <p role="alert" className="px-3 py-6 text-center text-sm text-red-700">
                  {recent.error.message}
                </p>
              ) : recent.data.items.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-brand-muted">
                  Nothing yet. Updates on your bookings and stays show up here.
                </p>
              ) : (
                recent.data.items.map((n) => <NotificationItem key={n.id} notification={n} onOpen={openOne} />)
              )}
            </div>
            <div className="border-t border-zinc-100 px-4 py-2.5 text-center">
              <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-semibold text-brand-primary hover:underline">
                See all notifications
              </Link>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
