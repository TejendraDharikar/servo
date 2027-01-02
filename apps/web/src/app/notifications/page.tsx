"use client";

import { Suspense } from "react";
import { CheckCheck } from "lucide-react";
import { NOTIFICATION_KEEP_DAYS } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { LoadMoreButton } from "@/components/catalog/result-states";
import { NotificationItem } from "@/components/notifications/notification-item";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { useInfiniteNotifications, useMarkNotificationsRead } from "@/hooks/use-notifications";
import { AppBanner } from "@/components/visual/app-banner";
import { Diorama, PostBoxScene } from "@/components/visual/diorama";
import { EmptyScene } from "@/components/visual/empty-scene";
import { Scene } from "@/components/visual/scene";

export default function NotificationsPage() {
  return (
    <PageShell width="max-w-4xl">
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
      <AppBanner
        eyebrow="Updates"
        title="Notifications"
        description={`What happened on your bookings and stays, from the last ${NOTIFICATION_KEEP_DAYS} days.`}
        scene={
          <Diorama size="sm">
            <PostBoxScene />
          </Diorama>
        }
        aside={
          unread > 0 && (
            <button
              type="button"
              onClick={() => markRead.mutate({ all: true })}
              disabled={markRead.isPending}
              className="btn-shine inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-primary shadow-lg shadow-black/20 hover:bg-brand-lavender disabled:opacity-60"
            >
              <CheckCheck className="h-4 w-4" aria-hidden />
              Mark all as read
            </button>
          )
        }
      />

      {list.isPending ? (
        <CenteredSpinner />
      ) : list.isError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {list.error.message}
        </p>
      ) : items.length === 0 ? (
        <EmptyScene>
          <p>No notifications yet. Updates on your bookings and stays show up here.</p>
        </EmptyScene>
      ) : (
        <div>
          <Scene enter="tip" className="space-y-1 rounded-2xl border border-zinc-200 bg-white p-2">
            {items.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onOpen={(opened) => !opened.readAt && markRead.mutate({ ids: [opened.id] })}
              />
            ))}
          </Scene>
          {list.hasNextPage && <LoadMoreButton onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage} />}
        </div>
      )}
    </div>
  );
}
