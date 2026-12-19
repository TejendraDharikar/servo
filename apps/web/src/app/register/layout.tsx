import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Join Servo free: book trusted local pros, offer your services, or rent out a spare room.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
