"use client";

import { startTransition, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, House, RotateCcw } from "lucide-react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { useServerStatus } from "@/hooks/use-server-status";
import { captureError } from "@/lib/sentry";
import { serverAwake } from "@/lib/server-wake";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const waking = useServerStatus() === "waking";
  const tryAgain = useCallback(
    () =>
      startTransition(() => {
        // What failed may have been loaded on the server, so ask it again too.
        router.refresh();
        reset();
      }),
    [router, reset],
  );

  useEffect(() => {
    console.error(error);
    captureError(error);
  }, [error]);

  // If the API was only asleep, open the page once it's up. Not if it was up all along: then
  // something else is wrong, and trying again by itself would never end.
  useEffect(() => {
    let gone = false;
    void serverAwake().then((result) => {
      if (!gone && result === "woke") tryAgain();
    });
    return () => {
      gone = true;
    };
  }, [tryAgain]);

  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="max-w-md text-center">
          <div
            className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${
              waking ? "wake-house bg-amber-50 text-amber-500" : "bg-red-50 text-red-600"
            }`}
          >
            {waking ? <House className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
          </div>
          <h1 className="mb-2 text-2xl font-extrabold">{waking ? "Almost there" : "Something went wrong"}</h1>
          <p className="mb-6 text-sm text-brand-muted">
            {waking
              ? "Servo is waking up. This page opens by itself in a moment."
              : "We couldn't load this page. This is usually temporary, so please try again."}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={tryAgain}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-primary-hover"
            >
              <RotateCcw className="h-4 w-4" />
              Try again
            </button>
            <Link
              href="/"
              className="rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-xs font-semibold hover:bg-zinc-50"
            >
              Go home
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
