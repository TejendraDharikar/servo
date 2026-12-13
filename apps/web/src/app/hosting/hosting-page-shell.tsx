"use client";

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { HostProfileDto } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { useHostProfile } from "@/hooks/use-rentals";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";

/**
 * Hosting sub-pages: signed-in users with a host profile only. Everyone else is sent back
 * to /hosting, which explains how to become a host.
 */
export function HostingPageShell({
  title,
  children,
}: {
  title: string;
  children: (profile: HostProfileDto) => React.ReactNode;
}) {
  return (
    <PageShell width="max-w-3xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Gate title={title}>{children}</Gate>
      </Suspense>
    </PageShell>
  );
}

function Gate({ title, children }: { title: string; children: (profile: HostProfileDto) => React.ReactNode }) {
  const { user, isLoading } = useRequireSignIn();
  const profileQuery = useHostProfile(Boolean(user));

  if (isLoading || !user || profileQuery.isPending) return <CenteredSpinner />;

  return (
    <div className="space-y-6">
      <Link
        href="/hosting"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to hosting
      </Link>
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="mb-6 text-2xl font-extrabold tracking-tight">{title}</h1>
        {profileQuery.isError ? (
          <p role="alert" className="text-sm text-red-700">
            {profileQuery.error.message}
          </p>
        ) : !profileQuery.data ? (
          <p className="text-sm text-brand-muted">
            Set up your host profile first.{" "}
            <Link href="/hosting" className="font-semibold text-brand-primary hover:underline">
              Become a host
            </Link>
          </p>
        ) : (
          children(profileQuery.data)
        )}
      </div>
    </div>
  );
}
