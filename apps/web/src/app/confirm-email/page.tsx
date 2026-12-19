"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { FormAlert } from "@/components/auth/form-field";
import { useConfirmEmail, useCurrentUser } from "@/hooks/use-auth";

export default function ConfirmEmailPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        {/* useSearchParams needs a Suspense boundary */}
        <Suspense fallback={null}>
          <ConfirmCard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

function ConfirmCard() {
  const token = useSearchParams().get("token") ?? "";
  const confirm = useConfirmEmail();
  const { data: user } = useCurrentUser();
  const started = useRef(false);

  // Opening the link is the confirmation: no button to press.
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    confirm.mutate({ token });
  }, [token, confirm]);

  const next = user?.role === "PROVIDER" ? { href: "/dashboard", label: "Go to your dashboard" } : { href: "/", label: "Go to Servo" };

  return (
    <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      {confirm.isSuccess ? (
        <>
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Email confirmed</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Thanks! <span className="font-medium text-foreground">{confirm.data.email}</span> is confirmed.
            </p>
          </div>
          <Link
            href={user ? next.href : "/login"}
            className="inline-block w-full rounded-md bg-foreground py-2 px-4 text-sm font-medium text-background hover:bg-foreground/90"
          >
            {user ? next.label : "Sign in"}
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight">
            {confirm.isError || !token ? "That link didn't work" : "Confirming your email…"}
          </h1>
          {!token && <FormAlert message="This link is missing its code. Open the link from the email again." />}
          <FormAlert message={confirm.error?.message} />
          {(confirm.isError || !token) && (
            <p className="text-xs text-muted-foreground">
              Signed in? Use &quot;Send it again&quot; in the bar at the top of the page for a new link.
            </p>
          )}
        </>
      )}
    </div>
  );
}
