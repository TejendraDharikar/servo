"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarCheck, Clock, ExternalLink, LayoutDashboard, ListChecks, Loader2, UserRound } from "lucide-react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { useCurrentUser } from "@/hooks/use-auth";
import { useMyProviderProfile } from "@/hooks/use-provider-workspace";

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
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">
              Provider dashboard
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-brand-text sm:text-3xl">
              Welcome, {user.name.split(" ")[0]}
            </h1>
          </div>
          {profile && (
            <Link
              href={`/providers/${profile.id}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-primary-hover"
            >
              View public profile
              <ExternalLink className="h-4 w-4" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-4">
          {/* Phones: all five side by side, icon over label, so none hides off the edge. */}
          <nav aria-label="Dashboard" className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap lg:flex-col">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[0.7rem] font-medium transition-colors sm:inline-flex sm:flex-row sm:gap-2 sm:px-3.5 sm:text-sm ${
                    active
                      ? "bg-brand-lavender font-semibold text-brand-primary"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-brand-text"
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

/** Card used for dashboard panels. */
export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-bold text-brand-text">{title}</h2>}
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
