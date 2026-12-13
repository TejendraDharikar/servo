"use client";

import { useState } from "react";
import type { ListBookingsQuery } from "@servo/contracts";
import { Panel } from "@/components/dashboard/dashboard-shell";
import { BookingList, BookingTabs } from "@/components/bookings/booking-list";
import { useBookings } from "@/hooks/use-bookings";

type Tab = "requests" | "upcoming" | "past";

const TAB_QUERIES: Record<Tab, Omit<ListBookingsQuery, "page" | "limit">> = {
  requests: { status: "PENDING", scope: "upcoming" },
  upcoming: { scope: "upcoming" },
  past: { scope: "past" },
};

const EMPTY: Record<Tab, string> = {
  requests: "No new requests. New bookings from customers show up here.",
  upcoming: "Nothing scheduled. Accepted and in-progress jobs show up here.",
  past: "No past jobs yet.",
};

export default function DashboardBookingsPage() {
  const [tab, setTab] = useState<Tab>("requests");
  const [page, setPage] = useState(1);
  const query = useBookings({ ...TAB_QUERIES[tab], page, limit: 10 });
  const pendingCount = useBookings({ status: "PENDING", limit: 1 }).data?.total;

  return (
    <Panel title="Bookings">
      <BookingTabs
        tabs={[
          { value: "requests", label: "Requests", count: pendingCount },
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
      />
      <BookingList query={query} viewer="provider" page={page} onPageChange={setPage} emptyMessage={EMPTY[tab]} />
    </Panel>
  );
}
