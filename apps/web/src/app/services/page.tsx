import { Suspense } from "react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { ServicesDiscoveryView } from "@/components/services/services-discovery-view";

export default function ServicesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="container mx-auto px-4 py-20 text-center text-sm text-brand-muted">
              Loading available services...
            </div>
          }
        >
          <ServicesDiscoveryView />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
