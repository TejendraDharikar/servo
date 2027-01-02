"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import type { RentalScope } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { BookingTabs } from "@/components/bookings/booking-list";
import { RentalList } from "@/components/rentals/rental-list";
import { useRentals } from "@/hooks/use-rentals";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { AppBanner } from "@/components/visual/app-banner";
import { Diorama, RoomScene } from "@/components/visual/diorama";

export default function MyStaysPage() {
  return (
    <PageShell width="max-w-4xl">
      <Suspense fallback={<CenteredSpinner />}>
        <MyStays />
      </Suspense>
    </PageShell>
  );
}

function MyStays() {
  const { user, isLoading } = useRequireSignIn();
  const [scope, setScope] = useState<Exclude<RentalScope, "all">>("upcoming");
  const [page, setPage] = useState(1);
  const query = useRentals({ as: "renter", scope, page, limit: 10 }, Boolean(user));

  if (isLoading || !user) return <CenteredSpinner />;

  return (
    <div>
      <AppBanner
        eyebrow="Rooms"
        title="My stays"
        description={
          <>
            Rooms you&apos;ve asked to rent. Requests for your own rooms are under{" "}
            <Link href="/hosting" className="font-semibold text-white underline underline-offset-4">
              Hosting
            </Link>
            .
          </>
        }
        scene={
          <Diorama size="sm">
            <RoomScene />
          </Diorama>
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

      <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
        <RentalList
          query={query}
          page={page}
          onPageChange={setPage}
          emptyMessage={
            scope === "upcoming" ? (
              <>
                No upcoming stays.{" "}
                <Link href="/rooms" className="font-semibold text-brand-primary hover:underline">
                  Find a room
                </Link>
              </>
            ) : (
              "Nothing here yet. Ended, declined and cancelled stays show up here."
            )
          }
        />
      </div>
    </div>
  );
}
