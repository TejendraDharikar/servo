"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import type { AdminProviderDto } from "@servo/contracts";
import { AdminShell, Panel } from "@/components/admin/admin-shell";
import { ModerationActions, ModerationHistory, StatusPill, type ModerationOption } from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { useAdminProvider, useModerateProvider, type ProviderModeration } from "@/hooks/use-admin";
import { formatDateTime, formatMonthYear, formatPrice } from "@/lib/format";

export default function AdminProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AdminShell>{() => <AdminProvider id={id} />}</AdminShell>;
}

function providerOptions(pro: AdminProviderDto): ModerationOption<ProviderModeration>[] {
  return [
    pro.isVerified
      ? {
          action: "unverify",
          label: "Remove verification",
          title: "Remove this pro's verified badge?",
          body: "Customers will no longer see them as verified. Their services stay up.",
          tone: "secondary",
        }
      : {
          action: "verify",
          label: "Verify pro",
          title: "Verify this pro?",
          body: "Only verify someone once you've checked who they are (for example ID) and that they can do the work they offer (for example a trade licence where one is needed). Customers see a verified badge on their profile and services.",
          tone: "primary",
        },
  ];
}

function AdminProvider({ id }: { id: string }) {
  const query = useAdminProvider(id);
  const moderate = useModerateProvider(id);

  if (query.isPending) return <CenteredSpinner />;
  if (query.isError) return <p role="alert" className="text-sm text-red-700">{query.error.message}</p>;

  const { provider: pro, services, history } = query.data;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/providers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to pros
      </Link>

      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
          {pro.name}
          {pro.isVerified ? <StatusPill tone="green">Verified</StatusPill> : <StatusPill tone="zinc">Not verified</StatusPill>}
        </h1>
        {pro.profession && <p className="mt-1 text-sm font-medium text-brand-primary">{pro.profession}</p>}
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-brand-muted">
          <span className="inline-flex items-center gap-1.5">
            <Mail className="h-4 w-4" /> {pro.email}
          </span>
          {pro.phone && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4" /> {pro.phone}
            </span>
          )}
          {pro.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> {pro.location}
            </span>
          )}
          <Link
            href={`/providers/${pro.id}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 font-semibold text-brand-primary hover:underline"
          >
            Public profile <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
        <p className="mt-2 text-xs text-brand-muted">
          Member since {formatMonthYear(pro.memberSince)}
          {pro.verifiedAt && ` · verified ${formatDateTime(pro.verifiedAt)}`}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Services up", value: `${pro.activeServicesCount} of ${pro.servicesCount}` },
            { label: "Jobs done", value: pro.completedJobs },
            { label: "Rating", value: pro.reviewsCount > 0 ? `${pro.rating.toFixed(1)}★ (${pro.reviewsCount})` : "None yet" },
            { label: "Verified", value: pro.isVerified ? "Yes" : "No" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-zinc-50 p-3">
              <dt className="text-xs text-brand-muted">{stat.label}</dt>
              <dd className="text-lg font-bold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
        {pro.bio ? (
          <p className="mt-4 whitespace-pre-line text-sm text-zinc-700">{pro.bio}</p>
        ) : (
          <p className="mt-4 text-sm text-brand-muted">No bio yet.</p>
        )}
        <div className="mt-5">
          <ModerationActions
            options={providerOptions(pro)}
            isPending={moderate.isPending}
            error={moderate.error?.message ?? null}
            run={(action, text, done) => moderate.mutate({ action, text }, { onSuccess: done })}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={`Services (${services.length})`}>
          {services.length === 0 ? (
            <p className="text-sm text-brand-muted">No services yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/services/${service.id}`}
                    target="_blank"
                    className="flex items-center justify-between gap-3 py-2.5 hover:bg-zinc-50/60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{service.name}</span>
                      <span className="block text-xs text-brand-muted">{service.category}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {!service.isActive && <StatusPill tone="zinc">Hidden</StatusPill>}
                      <span className="text-sm font-semibold tabular-nums">{formatPrice(service.price)}</span>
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
