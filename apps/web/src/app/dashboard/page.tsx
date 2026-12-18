"use client";

import Link from "next/link";
import { AlertTriangle, BellRing, CheckCircle2, Circle, Eye, Plus } from "lucide-react";
import { Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { RatingStars } from "@/components/ui/rating-stars";
import { useMyAvailability } from "@/hooks/use-availability";
import { useBookings } from "@/hooks/use-bookings";
import { useMyProviderProfile } from "@/hooks/use-provider-workspace";
import { formatPrice } from "@/lib/format";

export default function DashboardOverviewPage() {
  const profileQuery = useMyProviderProfile();
  const profile = profileQuery.data;

  return (
    <ProfileGate state={profileQuery}>
      {profile && <Overview profile={profile} />}
    </ProfileGate>
  );
}

function Overview({ profile }: { profile: NonNullable<ReturnType<typeof useMyProviderProfile>["data"]> }) {
  const activeServices = profile.services.filter((s) => s.isActive);
  const isListed = activeServices.length > 0;
  const availability = useMyAvailability();

  const checklist = [
    { done: Boolean(profile.profession), label: "Add your profession", href: "/dashboard/profile" },
    { done: Boolean(profile.location), label: "Set your service area", href: "/dashboard/profile" },
    { done: Boolean(profile.bio), label: "Write a short bio", href: "/dashboard/profile" },
    { done: Boolean(profile.avatarUrl), label: "Add a profile photo", href: "/dashboard/profile" },
    { done: isListed, label: "Publish at least one service", href: "/dashboard/services/new" },
    {
      done: availability.data?.usesDefaultHours === false,
      label: "Set your working hours",
      href: "/dashboard/availability",
    },
  ];
  const completed = checklist.filter((item) => item.done).length;

  return (
    <div className="space-y-6">
      <PendingRequestsNotice />

      {/* Directory visibility */}
      {isListed ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <Eye className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            <span className="font-semibold">You&apos;re listed.</span> Customers can find you on the providers and
            services pages.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="mb-2">
              <span className="font-semibold">You&apos;re not listed yet.</span> Customers only see providers with at
              least one active service.
            </p>
            <Link
              href="/dashboard/services/new"
              className="inline-flex items-center gap-1.5 font-semibold text-amber-900 underline-offset-2 hover:underline"
            >
              <Plus className="h-4 w-4" />
              Add your first service
            </Link>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Active services" value={`${activeServices.length} of ${profile.services.length}`} />
        <Stat
          label="Starting price"
          value={profile.startingPrice !== null ? formatPrice(profile.startingPrice) : "—"}
        />
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs">
          <span className="block text-xs text-brand-muted">Rating</span>
          {profile.reviewsCount > 0 ? (
            <RatingStars rating={profile.rating} reviewsCount={profile.reviewsCount} />
          ) : (
            <span className="text-sm font-semibold text-brand-text">No reviews yet</span>
          )}
        </div>
        <Stat label="Completed jobs" value={String(profile.completedJobs)} />
      </div>

      {/* Profile checklist */}
      {completed < checklist.length && (
        <Panel title={`Finish your profile (${completed}/${checklist.length})`}>
          <ul className="space-y-2.5">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 text-sm">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Done" />
                ) : (
                  <Circle className="h-4 w-4 text-zinc-300" aria-label="To do" />
                )}
                {item.done ? (
                  <span className="text-brand-muted line-through">{item.label}</span>
                ) : (
                  <Link href={item.href} className="font-medium text-brand-text hover:text-brand-primary">
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function PendingRequestsNotice() {
  const pending = useBookings({ status: "PENDING", limit: 1 }).data?.total ?? 0;
  if (pending === 0) return null;
  return (
    <Link
      href="/dashboard/bookings"
      className="flex items-center gap-3 rounded-2xl border border-brand-lavender-border bg-brand-lavender p-5 text-sm text-brand-primary transition-colors hover:bg-brand-lavender/70"
    >
      <BellRing className="h-5 w-5 shrink-0" />
      <span>
        <span className="font-semibold">
          {pending} new booking {pending === 1 ? "request" : "requests"}
        </span>{" "}
        waiting for your answer.
      </span>
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs">
      <span className="block text-xs text-brand-muted">{label}</span>
      <span className="text-lg font-bold text-brand-text">{value}</span>
    </div>
  );
}
