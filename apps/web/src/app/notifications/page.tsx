"use client";

import { Suspense } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { NOTIFICATION_KEEP_DAYS } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { LoadMoreButton } from "@/components/catalog/result-states";
import { NotificationItem } from "@/components/notifications/notification-item";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { useInfiniteNotifications, useMarkNotificationsRead } from "@/hooks/use-notifications";

export default function NotificationsPage() {
  return (
    <PageShell width="max-w-2xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Notifications />
      </Suspense>
    </PageShell>
  );
}

function Notifications() {
  const { user, isLoading } = useRequireSignIn();
  const list = useInfiniteNotifications(Boolean(user));
  const markRead = useMarkNotificationsRead();

  if (isLoading || !user) return <CenteredSpinner />;

  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const unread = list.data?.pages[0]?.unread ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Updates</span>
          <h1 className="text-3xl font-extrabold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-brand-muted">
            What happened on your bookings and stays, from the last {NOTIFICATION_KEEP_DAYS} days.
          </p>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => markRead.mutate({ all: true })}
            disabled={markRead.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-brand-text hover:bg-zinc-50 disabled:opacity-60"
          >
            <CheckCheck className="h-4 w-4 text-brand-primary" aria-hidden />
            Mark all as read
          </button>
        )}
      </div>

      {list.isPending ? (
        <CenteredSpinner />
      ) : list.isError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {list.error.message}
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-10 text-center">
          <Bell className="mx-auto mb-3 h-8 w-8 text-brand-primary" aria-hidden />
          <p className="text-sm text-brand-muted">No notifications yet. Updates on your bookings and stays show up here.</p>
        </div>
      ) : (
        <div>
          <div className="space-y-1 rounded-2xl border border-zinc-200 bg-white p-2">
            {items.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onOpen={(opened) => !opened.readAt && markRead.mutate({ ids: [opened.id] })}
              />
            ))}
          </div>
          {list.hasNextPage && <LoadMoreButton onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage} />}
        </div>
      )}
    </div>
  );
}
