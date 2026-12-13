"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import type { AdminHostFilter } from "@servo/contracts";
import { AdminShell, Pager, Panel } from "@/components/admin/admin-shell";
import { StatusPill } from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { useAdminHosts } from "@/hooks/use-admin";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatMonthYear } from "@/lib/format";

const FILTERS: { value: AdminHostFilter; label: string }[] = [
  { value: "unverified", label: "To verify" },
  { value: "verified", label: "Verified" },
  { value: "suspended", label: "Suspended" },
  { value: "all", label: "All" },
];

const isFilter = (value: string | null): value is AdminHostFilter => FILTERS.some((f) => f.value === value);

export default function AdminHostsPage() {
  return <AdminShell>{() => <HostList />}</AdminShell>;
}

function HostList() {
  const params = useSearchParams();
  const initial = params.get("filter");
  const [filter, setFilter] = useState<AdminHostFilter>(isFilter(initial) ? initial : "unverified");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(text.trim(), 300);
  const hosts = useAdminHosts(filter, query, page);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Hosts</h1>
        <p className="mt-1 text-sm text-brand-muted">
          Verify hosts once you&apos;ve checked who they are. Hosts waiting longest are first.
        </p>
      </div>

      <Panel
        title={FILTERS.find((f) => f.value === filter)!.label}
        action={
          <div role="tablist" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                onClick={() => {
                  setFilter(f.value);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  filter === f.value ? "bg-brand-primary text-white" : "border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        <label className="mb-4 flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 focus-within:border-brand-primary">
          <Search className="h-4 w-4 text-brand-muted" />
          <span className="sr-only">Search hosts</span>
          <input
            type="search"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>

        {hosts.isPending ? (
          <CenteredSpinner />
        ) : hosts.isError ? (
          <p role="alert" className="text-sm text-red-700">{hosts.error.message}</p>
        ) : hosts.data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-muted">
            {query ? "No hosts match that search." : filter === "unverified" ? "Nobody is waiting for verification." : "No hosts here."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-zinc-100">
              {hosts.data.items.map((host) => (
                <li key={host.id}>
                  <Link href={`/admin/hosts/${host.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-zinc-50/60">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {host.name}
                        {host.suspendedAt ? (
                          <StatusPill tone="red">Suspended</StatusPill>
                        ) : host.isVerified ? (
                          <StatusPill tone="green">Verified</StatusPill>
                        ) : (
                          <StatusPill tone="zinc">Not verified</StatusPill>
                        )}
                        {host.openReports > 0 && (
                          <StatusPill tone="amber">
                            {host.openReports} open {host.openReports === 1 ? "report" : "reports"}
                          </StatusPill>
                        )}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {host.email} · hosting since {formatMonthYear(host.hostSince)}
                      </p>
                    </div>
                    <p className="text-xs text-brand-muted">
                      {host.listingsCount} {host.listingsCount === 1 ? "room" : "rooms"} · {host.endedStays}{" "}
                      {host.endedStays === 1 ? "stay" : "stays"}
                      {host.reviewsCount > 0 ? ` · ${host.rating.toFixed(1)}★` : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} totalPages={hosts.data.totalPages} onChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
