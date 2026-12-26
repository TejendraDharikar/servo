"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  BellRing,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  ListChecks,
  Plus,
  Star,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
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
        <div className="flex items-start gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white p-5 text-sm text-emerald-800">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md shadow-emerald-500/30">
            <Eye className="h-5 w-5" />
          </span>
          <p className="pt-2">
            <span className="font-semibold">You&apos;re listed.</span> Customers can find you on the providers and
            services pages.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-4 rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-5 text-sm text-amber-900">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-md shadow-amber-400/30">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="pt-2">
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
      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={ListChecks} label="Active services" value={`${activeServices.length} of ${profile.services.length}`} />
        <Stat
          icon={BadgeDollarSign}
          label="Starting price"
          value={profile.startingPrice !== null ? formatPrice(profile.startingPrice) : "—"}
        />
        <Stat icon={Star} label="Rating" tone="amber">
          {profile.reviewsCount > 0 ? (
            <RatingStars rating={profile.rating} reviewsCount={profile.reviewsCount} />
          ) : (
            <span className="text-sm font-semibold text-brand-text">No reviews yet</span>
          )}
        </Stat>
        <Stat icon={Trophy} label="Completed jobs" value={String(profile.completedJobs)} tone="emerald" />
      </div>

      {/* Shortcuts to the pages a pro uses most. */}
      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
        <QuickAction href="/dashboard/services/new" icon={Plus} title="Add a service" text="Price, duration and photo" />
        <QuickAction href="/dashboard/availability" icon={Clock} title="Working hours" text="When customers can book" />
        <QuickAction href="/dashboard/profile" icon={UserRound} title="Your profile" text="Photo, bio and area" />
      </div>

      {/* Profile checklist */}
      {completed < checklist.length && (
        <Panel title={`Finish your profile (${completed}/${checklist.length})`}>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <ProgressRing done={completed} total={checklist.length} />
            <ul className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 rounded-xl bg-zinc-50/80 px-3 py-2.5 text-sm">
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
          </div>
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
      className="group lift flex items-center gap-4 rounded-3xl border border-brand-lavender-border bg-gradient-to-r from-brand-lavender to-white p-5 text-sm text-brand-primary"
    >
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-[#8b5cf6] text-white shadow-md shadow-brand-primary/30">
        <BellRing className="h-5 w-5" />
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400" />
        </span>
      </span>
      <span>
        <span className="font-semibold">
          {pending} new booking {pending === 1 ? "request" : "requests"}
        </span>{" "}
        waiting for your answer.
      </span>
      <ArrowRight className="ml-auto h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

const TONES = {
  brand: "from-brand-primary to-[#8b5cf6] shadow-brand-primary/30",
  amber: "from-amber-400 to-orange-400 shadow-amber-400/30",
  emerald: "from-emerald-400 to-teal-500 shadow-emerald-500/30",
} as const;

/** A number on the overview: an icon on a gradient tile, leaning towards the mouse. */
function Stat({
  icon: Icon,
  label,
  value,
  tone = "brand",
  children,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  tone?: keyof typeof TONES;
  children?: React.ReactNode;
}) {
  return (
    <div data-tilt="6" className="lift tilt-glare rounded-3xl border border-zinc-200/70 bg-white p-4 shadow-xs sm:p-5">
      <span
        className={`mb-4 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ${TONES[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="block text-xs font-medium text-brand-muted">{label}</span>
      {children ?? <span className="font-heading text-2xl font-bold tracking-tight text-brand-text">{value}</span>}
    </div>
  );
}

function QuickAction({ href, icon: Icon, title, text }: { href: string; icon: LucideIcon; title: string; text: string }) {
  return (
    <Link
      href={href}
      data-tilt="6"
      className="group lift tilt-glare glow-border flex items-center gap-4 rounded-3xl border border-zinc-200/70 bg-white p-4 shadow-xs"
    >
      <span className="icon-flip flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-lavender text-brand-primary group-hover:bg-brand-primary group-hover:text-white">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-brand-text">{title}</span>
        <span className="block truncate text-xs text-brand-muted">{text}</span>
      </span>
      <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-1 group-hover:text-brand-primary" />
    </Link>
  );
}

/** How much of the profile is filled in, as a ring that draws itself. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 42;
  const length = 2 * Math.PI * radius;
  const share = total ? done / total : 0;
  return (
    <div className="relative mx-auto h-28 w-28 shrink-0 sm:mx-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="progress-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6041a5" />
            <stop offset="100%" stopColor="#e07a5f" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--color-brand-lavender)" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="url(#progress-ring)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
          className="progress-ring"
          style={{ "--ring-length": length } as React.CSSProperties}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-heading text-2xl font-bold text-brand-text">{Math.round(share * 100)}%</span>
        <span className="text-[11px] text-brand-muted">done</span>
      </span>
    </div>
  );
}
