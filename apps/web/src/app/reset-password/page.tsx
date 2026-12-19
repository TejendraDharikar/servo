"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { FormAlert, FormField } from "@/components/auth/form-field";
import { useResetPassword } from "@/hooks/use-auth";

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must be at most 72 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The passwords don't match.", path: ["confirm"] });

type ResetValues = z.infer<typeof resetSchema>;

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        {/* useSearchParams needs a Suspense boundary */}
        <Suspense fallback={null}>
          <ResetCard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

function ResetCard() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const reset = useResetPassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });

  const onSubmit = handleSubmit(({ password }) =>
    reset.mutate(
      { token, password },
      { onSuccess: ({ user }) => router.push(user.role === "PROVIDER" ? "/dashboard" : "/") },
    ),
  );

  const askAgain = (
    <Link href="/forgot-password" className="text-foreground font-semibold hover:underline">
      Send a new link
    </Link>
  );

  return (
    <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Choose a new password</h1>
        <p className="text-sm text-muted-foreground mt-1">
          You&apos;ll be signed in here, and signed out everywhere else.
        </p>
      </div>

      {token ? (
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <FormAlert message={reset.error?.message} />
          <FormField
            id="password"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={errors.password?.message}
            {...register("password")}
          />
          <FormField
            id="confirm"
            label="Type it again"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...register("confirm")}
          />
          <button
            type="submit"
            disabled={reset.isPending || reset.isSuccess}
            className="w-full rounded-md bg-foreground py-2 px-4 text-sm font-medium text-background hover:bg-foreground/90 transition-colors disabled:opacity-60"
          >
            {reset.isPending ? "Saving…" : reset.isSuccess ? "Signing you in…" : "Save new password"}
          </button>
        </form>
      ) : (
        <FormAlert message="This link is missing its code. Open the link from the email again, or ask for a new one." />
      )}

      <p className="text-center text-xs text-muted-foreground">Link not working? {askAgain}</p>
    </div>
  );
}
