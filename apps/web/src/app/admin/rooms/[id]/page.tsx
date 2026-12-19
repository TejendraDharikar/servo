"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import type { AdminRoomDto } from "@servo/contracts";
import { AdminShell, Panel } from "@/components/admin/admin-shell";
import {
  ModerationActions,
  ModerationHistory,
  REPORT_REASON_LABEL,
  StatusPill,
  type ModerationOption,
} from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { RemoteImage } from "@/components/ui/remote-image";
import { useAdminRoom, useModerateRoom, type RoomModeration } from "@/hooks/use-admin";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ROOM_TYPE_LABEL, perUnit } from "@/lib/rentals";

export default function AdminRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AdminShell>{() => <AdminRoom id={id} />}</AdminShell>;
}

function roomOptions(data: AdminRoomDto): ModerationOption<RoomModeration>[] {
  const openReports = data.reports.filter((r) => r.status === "OPEN").length;
  const options: ModerationOption<RoomModeration>[] = [];
  if (!data.room.takenDownAt) {
    options.push({
      action: "suspend",
      label: "Take room down",
      title: "Take this room down?",
      body: "It disappears from search and its page, its open reports are resolved, and pending requests are cancelled. Accepted and current stays are not changed: contact those people yourself.",
      needsReason: true,
      tone: "danger",
    });
  } else {
    options.push({
      action: "restore",
      label: "Restore room",
      title: "Restore this room?",
      body: "It becomes visible again if its host has it switched on and their hosting isn't suspended.",
      tone: "primary",
    });
  }
  if (openReports > 0) {
    options.push({
      action: "dismiss-reports",
      label: `Dismiss ${openReports === 1 ? "report" : `${openReports} reports`}`,
      title: "Dismiss the open reports?",
      body: "Use this when the room is fine. The reports stay on record, marked dismissed. The room isn't changed.",
      tone: "secondary",
    });
  }
  return options;
}

function AdminRoom({ id }: { id: string }) {
  const query = useAdminRoom(id);
  const moderate = useModerateRoom(id);

  if (query.isPending) return <CenteredSpinner />;
  if (query.isError) return <p role="alert" className="text-sm text-red-700">{query.error.message}</p>;

  const { room, host, reports, history } = query.data;
  const publiclyVisible = room.isActive && !room.takenDown;

  return (
    <div className="space-y-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary">
        <ArrowLeft className="h-4 w-4" /> Back to reports
      </Link>

      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-5 sm:flex-row">
          <RemoteImage
            src={room.photoUrl}
            alt=""
            className="h-32 w-full shrink-0 rounded-xl object-cover sm:w-48"
            fallback={<div className="h-32 w-full shrink-0 rounded-xl bg-brand-lavender/60 sm:w-48" />}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
              {room.title}
              {room.takenDownAt && <StatusPill tone="red">Taken down</StatusPill>}
              {host.suspendedAt && <StatusPill tone="red">Host suspended</StatusPill>}
              {!room.isActive && <StatusPill tone="zinc">Hidden by host</StatusPill>}
              {publiclyVisible && <StatusPill tone="green">Live</StatusPill>}
            </h1>
            <p className="text-sm text-brand-muted">
              {ROOM_TYPE_LABEL[room.roomType]} in {room.area} · {formatPrice(room.price)}
              {perUnit(room.stayType)}
              {room.deposit ? ` · ${formatPrice(room.deposit)} deposit` : ""}
            </p>
            <p className="flex items-center gap-1.5 text-sm">
              <MapPin className="h-4 w-4 shrink-0 text-brand-muted" /> {room.address}
            </p>
            {room.takenDownAt && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                Taken down {formatDateTime(room.takenDownAt)}: {room.takenDownReason}
              </p>
            )}
            {publiclyVisible && (
              <p>
                <Link
                  href={`/rooms/${room.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                >
                  View public page <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </p>
            )}
          </div>
        </div>
        {room.photos.length > 1 && (
          <ul aria-label={`All ${room.photos.length} photos`} className="mt-4 flex flex-wrap gap-2">
            {room.photos.map((src, i) => (
              <li key={src} className="relative h-20 w-28 overflow-hidden rounded-lg bg-zinc-100">
                <a href={src} target="_blank" rel="noreferrer" aria-label={`Open photo ${i + 1}`}>
                  <RemoteImage src={src} alt="" sizes="112px" className="object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 whitespace-pre-line text-sm text-zinc-700">{room.description}</p>
        {room.houseRules && <p className="mt-2 whitespace-pre-line text-sm text-zinc-600">House rules: {room.houseRules}</p>}
        <div className="mt-5 space-y-2">
          <ModerationActions
            options={roomOptions(query.data)}
            isPending={moderate.isPending}
            error={moderate.error?.message ?? null}
            run={(action, text, done) => moderate.mutate({ action, text }, { onSuccess: done })}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title={`Reports (${reports.length})`}>
            {reports.length === 0 ? (
              <p className="text-sm text-brand-muted">No reports.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {reports.map((report) => (
                  <li key={report.id} className="py-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {REPORT_REASON_LABEL[report.reason]}
                      <StatusPill tone={report.status === "OPEN" ? "amber" : "zinc"}>
                        {report.status === "OPEN" ? "Open" : report.status === "RESOLVED" ? "Resolved" : "Dismissed"}
                      </StatusPill>
                    </p>
                    {report.details && <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">{report.details}</p>}
                    <p className="mt-1 text-xs text-brand-muted">
                      {report.reporter.name} ({report.reporter.email}) · {formatDateTime(report.createdAt)}
                      {report.reviewedAt && ` · handled by ${report.reviewedBy ?? "a former admin"}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="History">
            <ModerationHistory items={history} />
          </Panel>
        </div>

        <Panel title="Host">
          <div className="space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {host.name}
              {host.isVerified ? <StatusPill tone="green">Verified</StatusPill> : <StatusPill tone="zinc">Not verified</StatusPill>}
            </p>
            <p className="flex items-center gap-1.5 break-all text-brand-muted">
              <Mail className="h-4 w-4 shrink-0" /> {host.email}
            </p>
            {host.phone && (
              <p className="flex items-center gap-1.5 text-brand-muted">
                <Phone className="h-4 w-4 shrink-0" /> {host.phone}
              </p>
            )}
            <p className="text-xs text-brand-muted">
              {host.listingsCount} {host.listingsCount === 1 ? "room" : "rooms"} · {host.endedStays} completed{" "}
              {host.endedStays === 1 ? "stay" : "stays"} ·{" "}
              {host.reviewsCount > 0 ? `${host.rating.toFixed(1)}★ from ${host.reviewsCount}` : "no reviews"} ·{" "}
              {host.openReports} open {host.openReports === 1 ? "report" : "reports"}
            </p>
            <Link href={`/admin/hosts/${host.id}`} className="inline-block text-xs font-semibold text-brand-primary hover:underline">
              Verify or suspend this host
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
