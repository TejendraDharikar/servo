"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import type { BookingScope } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { BookingList, BookingTabs } from "@/components/bookings/booking-list";
import { useBookings } from "@/hooks/use-bookings";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { AppBanner } from "@/components/visual/app-banner";
import { BookScene } from "@/components/home/step-scenes";
import { Diorama } from "@/components/visual/diorama";

export default function MyBookingsPage() {
  return (
    <PageShell width="max-w-5xl">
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
      <AppBanner
        eyebrow="Bookings"
        title={isProvider ? "Jobs booked with you" : "My bookings"}
        description={
          isProvider ? (
            <>
              Manage requests from your{" "}
              <Link href="/dashboard/bookings" className="font-semibold text-white underline underline-offset-4">
                dashboard
              </Link>
              .
            </>
          ) : (
            "Every job you've booked, what's next for each, and the ones already done."
          )
        }
        scene={
          <Diorama size="sm">
            <BookScene />
          </Diorama>
        }
        aside={
          !isProvider && (
            <Link
              href="/services"
              className="btn-shine inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-primary shadow-lg shadow-black/20 hover:bg-brand-lavender"
            >
              Book a service
            </Link>
          )
        }
      />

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

      <div>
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
