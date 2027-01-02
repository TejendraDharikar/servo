"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ServerWakeNotice } from "@/components/layout/server-wake-notice";
import { TiltLayer } from "@/components/ui/tilt-layer";

export default function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TiltLayer />
      {children}
      <ServerWakeNotice />
    </QueryClientProvider>
  );
}
