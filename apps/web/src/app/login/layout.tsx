import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Servo to book pros, rent rooms and manage your bookings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
