"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import type { BookingScope } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { BookingList, BookingTabs } from "@/components/bookings/booking-list";
import { useBookings } from "@/hooks/use-bookings";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";

export default function MyBookingsPage() {
  return (
    <PageShell width="max-w-4xl">
      <Suspense fallback={<CenteredSpinner />}>
        <MyBookings />
      </Suspense>
    </PageShell>
  );
}

function MyBookings() {
  const { user, isLoading } = useRequireSignIn();
  const [scope, setScope] = useState<Exclude<BookingScope, "all">>("upcoming");
  const [page, setPage] = useState(1);
  const query = useBookings({ scope, page, limit: 10 }, Boolean(user));

  if (isLoading || !user) return <CenteredSpinner />;

  const isProvider = user.role === "PROVIDER";

  return (
    <div>
      <div className="mb-6">
        <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Bookings</span>
        <h1 className="text-3xl font-extrabold tracking-tight">{isProvider ? "Jobs booked with you" : "My bookings"}</h1>
        {isProvider && (
          <p className="mt-1 text-sm text-brand-muted">
            Manage requests from your{" "}
            <Link href="/dashboard/bookings" className="font-semibold text-brand-primary hover:underline">
              dashboard
            </Link>
            .
          </p>
        )}
      </div>

      <BookingTabs
        tabs={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
        ]}
        value={scope}
        onChange={(next) => {
          setScope(next);
          setPage(1);
        }}
      />

      <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
        <BookingList
          query={query}
          viewer={isProvider ? "provider" : "customer"}
          page={page}
          onPageChange={setPage}
          emptyMessage={
            scope === "upcoming" ? (
              <>
                No upcoming bookings.{" "}
                {!isProvider && (
                  <Link href="/services" className="font-semibold text-brand-primary hover:underline">
                    Find a service
                  </Link>
                )}
              </>
            ) : (
              "Nothing here yet. Finished, declined and cancelled bookings show up here."
            )
          }
        />
      </div>
    </div>
  );
}
