"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import type { AuthUser } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";

const TABS = [
  { href: "/admin", label: "Reports" },
  { href: "/admin/hosts", label: "Hosts" },
  { href: "/admin/providers", label: "Pros" },
  { href: "/admin/categories", label: "Categories" },
];

/** Admin pages: signed-in admins only. Others see a short refusal (the API refuses them too). */
export function AdminShell({ children }: { children: (user: AuthUser) => React.ReactNode }) {
  return (
    <PageShell width="max-w-5xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Gate>{children}</Gate>
      </Suspense>
    </PageShell>
  );
}

function Gate({ children }: { children: (user: AuthUser) => React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoading } = useRequireSignIn();
  if (isLoading || !user) return <CenteredSpinner />;

  if (user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-zinc-200/80 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-extrabold tracking-tight">Admins only</h1>
        <p className="mt-2 text-sm text-brand-muted">This area is for Servo&apos;s moderation team.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-brand-primary hover:underline">
          Go home
        </Link>
      </div>
    );
  }

  const active = (href: string) => (href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/rooms") : pathname.startsWith(href));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary">
          <ShieldCheck className="h-4 w-4" /> Admin
        </span>
        <nav aria-label="Admin sections" className="flex gap-2">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active(tab.href) ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                active(tab.href)
                  ? "bg-brand-primary text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
      {children(user)}
    </div>
  );
}

export function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const button = "rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-40";
  return (
    <div className="mt-4 flex items-center justify-between">
      <button type="button" className={button} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="text-xs text-brand-muted">
        Page {page} of {totalPages}
      </span>
      <button type="button" className={button} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
