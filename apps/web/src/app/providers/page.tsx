import { Suspense } from "react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { ProvidersDiscoveryView } from "@/components/providers/providers-discovery-view";

export default function ProvidersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="container mx-auto px-4 py-20 text-center text-sm text-brand-muted">
              Loading specialists directory...
            </div>
          }
        >
          <ProvidersDiscoveryView />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
