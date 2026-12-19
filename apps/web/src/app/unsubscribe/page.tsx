"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BellOff, BellRing } from "lucide-react";
import { EMAIL_TOPIC_INFO } from "@servo/contracts";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { FormAlert } from "@/components/auth/form-field";
import { useUnsubscribe, useUnsubscribeLink } from "@/hooks/use-email-preferences";

export default function UnsubscribePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        {/* useSearchParams needs a Suspense boundary */}
        <Suspense fallback={null}>
          <UnsubscribeCard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

const button =
  "inline-block w-full rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90 disabled:opacity-60";
const quiet = "text-sm font-semibold text-brand-primary hover:underline";

/**
 * Opening the link only shows what it's for: unsubscribing takes a press, so mail scanners
 * that open links can't unsubscribe anyone. (Mail apps' own button posts to /unsubscribe/one-click.)
 */
function UnsubscribeCard() {
  const token = useSearchParams().get("token") ?? "";
  const link = useUnsubscribeLink(token);
  const change = useUnsubscribe(token);

  if (!token || link.isError) {
    return (
      <Card>
        <h1 className="text-2xl font-bold tracking-tight">That link didn&apos;t work</h1>
        <FormAlert
          message={link.error?.message ?? "This link is missing its code. Open the link from the email again."}
        />
        <Link href="/account#emails" className={quiet}>
          Choose your emails in your account settings
        </Link>
      </Card>
    );
  }
  if (!link.data) return <Card>Loading…</Card>;

  const what = EMAIL_TOPIC_INFO[link.data.topic].label.toLowerCase();
  const subscribed = link.data.subscribed;

  return (
    <Card>
      {subscribed ? (
        <BellRing className="mx-auto h-10 w-10 text-brand-primary" aria-hidden />
      ) : (
        <BellOff className="mx-auto h-10 w-10 text-emerald-600" aria-hidden />
      )}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {subscribed ? `Stop emails about ${what}?` : `You won't get emails about ${what}`}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {subscribed ? "For" : "Sent to"} <span className="font-medium text-foreground">{link.data.email}</span>.{" "}
          Emails about your account, password, bookings and stays still arrive.
        </p>
      </div>
      <FormAlert message={change.error?.message} />
      <button
        type="button"
        className={button}
        disabled={change.isPending}
        onClick={() => change.mutate({ subscribed: !subscribed })}
      >
        {change.isPending ? "Saving…" : subscribed ? "Unsubscribe" : "Undo: keep getting them"}
      </button>
      <Link href="/account#emails" className={quiet}>
        All email settings
      </Link>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      {children}
    </div>
  );
}
