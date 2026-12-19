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
import { useLogin } from "@/hooks/use-auth";
import { safeRedirectPath } from "@/lib/form-errors";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        {/* useSearchParams needs a Suspense boundary */}
        <Suspense fallback={null}>
          <LoginCard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

function LoginCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeRedirectPath(searchParams.get("next"));
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, { onSuccess: () => router.push(next) }),
  );

  return (
    <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground mt-1">Sign in to your Servo account</p>
      </div>

      <form className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormAlert message={login.error?.message} />

        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <p className="-mt-2 text-right text-xs">
          <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground hover:underline">
            Forgot password?
          </Link>
        </p>

        <button
          type="submit"
          disabled={login.isPending}
          className="w-full rounded-md bg-foreground py-2 px-4 text-sm font-medium text-background hover:bg-foreground/90 transition-colors disabled:opacity-60"
        >
          {login.isPending ? "Signing in…" : "Sign In"}
        </button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="text-foreground font-semibold hover:underline">
          Create account
        </Link>
      </p>
    </div>
  );
}
