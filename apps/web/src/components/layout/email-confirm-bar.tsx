"use client";

import { MailWarning } from "lucide-react";
import { useCurrentUser, useResendEmailConfirmation } from "@/hooks/use-auth";

/** Asks signed-in people who haven't opened the sign-up link yet to confirm their email. */
export function EmailConfirmBar() {
  const { data: user } = useCurrentUser();
  const resend = useResendEmailConfirmation();
  if (!user || user.emailVerified) return null;

  const pro = user.role === "PROVIDER";
  return (
    <div role="status" className="border-t border-amber-200 bg-amber-50 text-amber-900">
      <div className="container mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-8">
        <MailWarning className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          Confirm your email: open the link we sent to <strong className="font-semibold">{user.email}</strong>.
          {pro ? " Your services can't go public until you do." : " Hosts need it before listing rooms."}
        </span>
        {resend.isSuccess ? (
          <span className="font-medium">New link sent.</span>
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-60"
          >
            {resend.isPending ? "Sending…" : "Send it again"}
          </button>
        )}
        {resend.error && <span className="text-red-700">{resend.error.message}</span>}
      </div>
    </div>
  );
}
