import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const metadata: Metadata = {
  title: "Provider dashboard",
  robots: NO_INDEX,
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
