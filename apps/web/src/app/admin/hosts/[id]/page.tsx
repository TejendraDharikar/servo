"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import type { AdminHostDetailDto } from "@servo/contracts";
import { AdminShell, Panel } from "@/components/admin/admin-shell";
import { ModerationActions, ModerationHistory, StatusPill, type ModerationOption } from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { useAdminHost, useModerateHost, type HostModeration } from "@/hooks/use-admin";
import { formatDateTime, formatMonthYear } from "@/lib/format";

export default function AdminHostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AdminShell>{() => <AdminHost id={id} />}</AdminShell>;
}

function hostOptions({ host }: AdminHostDetailDto): ModerationOption<HostModeration>[] {
  const options: ModerationOption<HostModeration>[] = [];
  if (host.suspendedAt) {
    options.push({
      action: "restore",
      label: "Restore hosting",
      title: "Restore this host's hosting?",
      body: "Their rooms become visible again (except rooms you took down one by one) and they can list rooms and accept stays.",
      tone: "primary",
    });
    return options;
  }
  options.push(
    host.isVerified
      ? {
          action: "unverify",
          label: "Remove verification",
          title: "Remove this host's verified badge?",
          body: "Renters will no longer see them as verified. Their rooms stay up.",
          tone: "secondary",
        }
      : {
          action: "verify",
          label: "Verify host",
          title: "Verify this host?",
          body: "Only verify someone once you've checked who they are (for example ID and proof of address). Renters see a verified badge on their rooms.",
          tone: "primary",
        },
    {
      action: "suspend",
      label: "Suspend hosting",
      title: "Suspend this host's hosting?",
      body: "All their rooms disappear from search, open reports on them are resolved, and pending requests are cancelled. They can't list rooms or accept stays until you restore them. Accepted and current stays aren't changed.",
      needsReason: true,
      tone: "danger",
    },
  );
  return options;
}

function AdminHost({ id }: { id: string }) {
  const query = useAdminHost(id);
  const moderate = useModerateHost(id);

  if (query.isPending) return <CenteredSpinner />;
  if (query.isError) return <p role="alert" className="text-sm text-red-700">{query.error.message}</p>;

  const { host, rooms, history } = query.data;

  return (
    <div className="space-y-6">
      <Link href="/admin/hosts" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary">
        <ArrowLeft className="h-4 w-4" /> Back to hosts
      </Link>

      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
          {host.name}
          {host.suspendedAt ? (
            <StatusPill tone="red">Hosting suspended</StatusPill>
          ) : host.isVerified ? (
            <StatusPill tone="green">Verified</StatusPill>
          ) : (
            <StatusPill tone="zinc">Not verified</StatusPill>
          )}
        </h1>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-brand-muted">
          <span className="inline-flex items-center gap-1.5">
            <Mail className="h-4 w-4" /> {host.email}
          </span>
          {host.phone && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4" /> {host.phone}
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-brand-muted">
          Member since {formatMonthYear(host.memberSince)} · hosting since {formatMonthYear(host.hostSince)}
          {host.verifiedAt && ` · verified ${formatDateTime(host.verifiedAt)}`}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Rooms", value: host.listingsCount },
            { label: "Completed stays", value: host.endedStays },
            { label: "Rating", value: host.reviewsCount > 0 ? `${host.rating.toFixed(1)}★ (${host.reviewsCount})` : "None yet" },
            { label: "Open reports", value: host.openReports },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-zinc-50 p-3">
              <dt className="text-xs text-brand-muted">{stat.label}</dt>
              <dd className="text-lg font-bold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 whitespace-pre-line text-sm text-zinc-700">{host.about}</p>
        {host.suspendedAt && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            Suspended {formatDateTime(host.suspendedAt)}: {host.suspensionReason}
          </p>
        )}
        <div className="mt-5">
          <ModerationActions
            options={hostOptions(query.data)}
            isPending={moderate.isPending}
            error={moderate.error?.message ?? null}
            run={(action, text, done) => moderate.mutate({ action, text }, { onSuccess: done })}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={`Rooms (${rooms.length})`}>
          {rooms.length === 0 ? (
            <p className="text-sm text-brand-muted">No rooms listed.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {rooms.map((room) => (
                <li key={room.id}>
                  <Link href={`/admin/rooms/${room.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-zinc-50/60">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{room.title}</span>
                      <span className="block text-xs text-brand-muted">{room.area}</span>
                    </span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {room.takenDownAt && <StatusPill tone="red">Taken down</StatusPill>}
                      {!room.isActive && <StatusPill tone="zinc">Hidden</StatusPill>}
                      {room.openReports > 0 && <StatusPill tone="amber">{room.openReports} open</StatusPill>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="History">
          <ModerationHistory items={history} />
        </Panel>
      </div>
    </div>
  );
}
