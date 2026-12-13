"use client";

import { useState } from "react";
import Link from "next/link";
import type { ReportQueueFilter, ReportReason } from "@servo/contracts";
import { AdminShell, Pager, Panel } from "@/components/admin/admin-shell";
import { REPORT_REASON_LABEL, StatusPill } from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { useAdminSummary, useReportedRooms } from "@/hooks/use-admin";
import { formatDateTime } from "@/lib/format";

export default function AdminReportsPage() {
  return <AdminShell>{() => <ReportsQueue />}</AdminShell>;
}

function ReportsQueue() {
  const [filter, setFilter] = useState<ReportQueueFilter>("open");
  const [page, setPage] = useState(1);
  const summary = useAdminSummary();
  const reports = useReportedRooms(filter, page);

  const tiles = summary.data
    ? [
        { label: "Open reports", value: summary.data.openReports, href: null },
        { label: "Rooms reported", value: summary.data.roomsWithOpenReports, href: null },
        { label: "Hosts to verify", value: summary.data.unverifiedHosts, href: "/admin/hosts" },
        { label: "Pros to verify", value: summary.data.unverifiedProviders, href: "/admin/providers" },
        { label: "Rooms taken down", value: summary.data.takenDownRooms, href: null },
        { label: "Hosting suspended", value: summary.data.suspendedHosts, href: "/admin/hosts?filter=suspended" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-brand-muted">
          Rooms people have reported, most reported first. Reports never hide a room on their own: you decide.
        </p>
      </div>

      {summary.isError ? (
        <p role="alert" className="text-sm text-red-700">{summary.error.message}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {tiles.map((tile) => {
            const inner = (
              <>
                <dt className="text-xs text-brand-muted">{tile.label}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{tile.value}</dd>
              </>
            );
            const cls = "block rounded-xl border border-zinc-200/80 bg-white p-4 shadow-2xs";
            return tile.href ? (
              <Link key={tile.label} href={tile.href} className={`${cls} hover:border-brand-primary`}>
                {inner}
              </Link>
            ) : (
              <div key={tile.label} className={cls}>
                {inner}
              </div>
            );
          })}
        </dl>
      )}

      <Panel
        title={filter === "open" ? "Needs a decision" : "Every reported room"}
        action={
          <div role="tablist" className="flex gap-2">
            {(["open", "all"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => {
                  setFilter(value);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  filter === value ? "bg-brand-primary text-white" : "border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {value === "open" ? "Open" : "All"}
              </button>
            ))}
          </div>
        }
      >
        {reports.isPending ? (
          <CenteredSpinner />
        ) : reports.isError ? (
          <p role="alert" className="text-sm text-red-700">{reports.error.message}</p>
        ) : reports.data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-muted">
            {filter === "open" ? "No open reports. All clear." : "No room has been reported yet."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-zinc-100">
              {reports.data.items.map((item) => (
                <li key={item.room.id}>
                  <Link
                    href={`/admin/rooms/${item.room.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-zinc-50/60"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {item.room.title}
                        {item.room.takenDownAt && <StatusPill tone="red">Taken down</StatusPill>}
                        {item.host.suspendedAt && <StatusPill tone="red">Host suspended</StatusPill>}
                        {!item.room.isActive && <StatusPill tone="zinc">Hidden by host</StatusPill>}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {item.room.area} · {item.host.name}
                        {item.host.isVerified ? " (verified)" : ""} · last report {formatDateTime(item.lastReportedAt)}
                      </p>
                      {Object.keys(item.reasons).length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-1">
                          {(Object.entries(item.reasons) as [ReportReason, number][]).map(([reason, count]) => (
                            <StatusPill key={reason} tone="amber">
                              {REPORT_REASON_LABEL[reason]} × {count}
                            </StatusPill>
                          ))}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold tabular-nums">{item.openReports}</p>
                      <p className="text-[12px] text-brand-muted">
                        open of {item.totalReports}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} totalPages={reports.data.totalPages} onChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
