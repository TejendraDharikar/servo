import type { Metadata } from "next";
import "./globals.css";
import AppProviders from "@/components/app-providers";

export const metadata: Metadata = {
  title: "Servo - On-Demand Services",
  description: "Connect with verified local service providers quickly and reliably.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
