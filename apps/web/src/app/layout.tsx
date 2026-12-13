import type { Metadata } from "next";
import { Figtree, Fraunces } from "next/font/google";
import "./globals.css";
import AppProviders from "@/components/app-providers";

// Self-hosted at build time by next/font: no request to Google from the browser, no layout shift.
const body = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  axes: ["SOFT", "opsz"],
});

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
    <html lang="en" className={`h-full antialiased ${body.variable} ${display.variable}`}>
      <body className="min-h-full flex flex-col">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
