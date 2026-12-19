"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { FormAlert, FormField } from "@/components/auth/form-field";
import { useForgotPassword } from "@/hooks/use-auth";

const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = handleSubmit((values) => forgot.mutate(values));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 shadow-sm">
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight">Forgot your password?</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Enter the email you sign in with and we&apos;ll send you a link to choose a new one.
            </p>
          </div>

          {forgot.isSuccess ? (
            <div className="space-y-4 text-sm">
              <FormAlert tone="success" message="Check your email." />
              <p className="text-muted-foreground">
                If an account uses <span className="font-medium text-foreground">{getValues("email")}</span>, a link
                is on its way. It works once, for the next hour. Nothing there? Check your spam folder, or try again
                in a few minutes.
              </p>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit} noValidate>
              <FormAlert message={forgot.error?.message} />
              <FormField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                error={errors.email?.message}
                {...register("email")}
              />
              <button
                type="submit"
                disabled={forgot.isPending}
                className="w-full rounded-md bg-foreground py-2 px-4 text-sm font-medium text-background hover:bg-foreground/90 transition-colors disabled:opacity-60"
              >
                {forgot.isPending ? "Sending…" : "Send reset link"}
              </button>
            </form>
          )}

          <p className="text-center text-xs text-muted-foreground">
            Remembered it?{" "}
            <Link href="/login" className="text-foreground font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
