"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarCheck, Clock, ExternalLink, LayoutDashboard, ListChecks, Loader2, UserRound } from "lucide-react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { useCurrentUser } from "@/hooks/use-auth";
import { useMyProviderProfile } from "@/hooks/use-provider-workspace";
import { InitialsFallback, RemoteImage } from "@/components/ui/remote-image";
import { AppBanner } from "@/components/visual/app-banner";
import { DoneScene } from "@/components/home/step-scenes";
import { Diorama } from "@/components/visual/diorama";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/bookings", label: "Bookings", icon: CalendarCheck },
  { href: "/dashboard/services", label: "Services", icon: ListChecks },
  { href: "/dashboard/availability", label: "Availability", icon: Clock },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 items-center justify-center px-4 py-24 text-center">{children}</div>;
}

/** Layout for /dashboard: only signed-in providers get past it. */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isPending, isError } = useCurrentUser();
  const isProvider = user?.role === "PROVIDER";
  const { data: profile } = useMyProviderProfile(isProvider);

  const signedOut = !isPending && !isError && !user;
  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);

  let content: React.ReactNode;
  if (isPending || signedOut) {
    content = (
      <CenteredMessage>
        <Loader2 className="h-6 w-6 animate-spin text-brand-primary" aria-label="Loading" />
      </CenteredMessage>
    );
  } else if (isError) {
    content = (
      <CenteredMessage>
        <p className="text-sm text-brand-muted">Can&apos;t reach the Servo server right now. Please try again shortly.</p>
      </CenteredMessage>
    );
  } else if (!isProvider) {
    content = (
      <CenteredMessage>
        <div className="max-w-md">
          <h1 className="mb-2 text-2xl font-extrabold text-brand-text">The dashboard is for service providers</h1>
          <p className="mb-6 text-sm text-brand-muted">
            You&apos;re signed in as a customer. Browse services to find someone for your next job.
          </p>
          <Link
            href="/services"
            className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover"
          >
            Browse services
          </Link>
        </div>
      </CenteredMessage>
    );
  } else {
    content = (
      <div className="container mx-auto max-w-6xl flex-1 px-4 py-10 sm:px-8">
        <AppBanner
          eyebrow="Provider dashboard"
          title={`Welcome, ${user.name.split(" ")[0]}`}
          description={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          scene={
            <Diorama size="sm">
              <DoneScene />
            </Diorama>
          }
          aside={
            profile && (
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 overflow-hidden rounded-2xl border-2 border-white/70 shadow-lg shadow-black/30">
                  <RemoteImage
                    src={profile.avatarUrl}
                    alt=""
                    sizes="64px"
                    className="object-cover"
                    fallback={<InitialsFallback name={user.name} className="text-lg" />}
                  />
                </div>
                <Link
                  href={`/providers/${profile.id}`}
                  className="btn-shine inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
                >
                  View public profile
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            )
          }
        />

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-4">
          {/* Phones: all five side by side, icon over label, so none hides off the edge. */}
          <nav
            aria-label="Dashboard"
            className="grid grid-cols-5 gap-1 rounded-3xl border border-white bg-white/80 p-1.5 shadow-lg shadow-brand-primary/5 backdrop-blur sm:flex sm:flex-wrap lg:sticky lg:top-24 lg:flex-col lg:p-2.5"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`group flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[0.7rem] font-medium sm:inline-flex sm:flex-row sm:gap-2.5 sm:px-3.5 sm:py-2.5 sm:text-sm ${
                    active
                      ? "bg-gradient-to-r from-brand-primary to-[#8b5cf6] font-semibold text-white shadow-md shadow-brand-primary/30"
                      : "text-zinc-600 hover:translate-x-0.5 hover:bg-brand-lavender/60 hover:text-brand-primary"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" />
                  <span className="max-w-full truncate">{label}</span>
                </Link>
              );
            })}
          </nav>
          <section className="lg:col-span-3">{children}</section>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />
      <main className="flex flex-1 flex-col">{content}</main>
      <Footer />
    </div>
  );
}

/** The title row of a dashboard page: heading and a line of context, with an action on the right. */
export function PageHeading({
  title,
  description,
  action,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-brand-text">{title}</h2>
        {description && <p className="mt-1 text-sm text-brand-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A numbered card of a dashboard form. */
export function FormSection({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-[0_1px_0_#fff_inset,0_24px_48px_-32px_rgb(96_65_165/0.35)] sm:p-7">
      <div className="mb-5 flex items-center gap-3.5">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-primary to-[#8b5cf6] font-heading text-sm font-bold text-white shadow-md shadow-brand-primary/30"
        >
          {step}
        </span>
        <div>
          <h3 className="font-heading text-lg font-bold tracking-tight text-brand-text">{title}</h3>
          <p className="text-xs text-brand-muted">{description}</p>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** Card used for dashboard panels. */
export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-[0_1px_0_#fff_inset,0_24px_48px_-32px_rgb(96_65_165/0.35)] sm:p-7">
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="font-heading text-xl font-bold tracking-tight text-brand-text">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

/** Shared loading / error handling for pages that need the provider profile. */
export function ProfileGate({
  state,
  children,
}: {
  state: { isPending: boolean; isError: boolean; error: Error | null; refetch: () => unknown };
  children: React.ReactNode;
}) {
  if (state.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-brand-primary" aria-label="Loading" />
      </div>
    );
  }
  if (state.isError) {
    return (
      <Panel>
        <p className="mb-4 text-sm text-red-700">{state.error?.message ?? "Couldn't load your profile."}</p>
        <button
          type="button"
          onClick={() => state.refetch()}
          className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
        >
          Try again
        </button>
      </Panel>
    );
  }
  return <>{children}</>;
}
