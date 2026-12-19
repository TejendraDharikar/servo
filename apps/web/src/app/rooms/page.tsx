import { Suspense } from "react";
import type { Metadata } from "next";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { CenteredSpinner } from "@/components/layout/page-shell";
import { RoomsDiscoveryView } from "@/components/rentals/rooms-discovery-view";

export const metadata: Metadata = {
  title: "Rooms to rent",
  description: "Spare rooms from local hosts, by the month or by the night. See the price, deposit and house rules before you ask.",
  alternates: { canonical: "/rooms" },
};

export default function RoomsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<CenteredSpinner />}>
          <RoomsDiscoveryView />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
