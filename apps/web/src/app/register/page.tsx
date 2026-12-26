"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert, FormField } from "@/components/auth/form-field";
import { useRegister } from "@/hooks/use-auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must be at most 72 characters."),
  role: z.enum(["CUSTOMER", "PROVIDER"]),
});

type RegisterValues = z.infer<typeof registerSchema>;

const roleOptions = [
  { value: "CUSTOMER", title: "I need a service", hint: "Book trusted local pros" },
  { value: "PROVIDER", title: "I offer services", hint: "Get booked by customers" },
] as const;

export default function RegisterPage() {
  const router = useRouter();
  const registerUser = useRegister();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "CUSTOMER" },
  });

  const selectedRole = useWatch({ control, name: "role" });

  const onSubmit = handleSubmit((values) =>
    registerUser.mutate(values, {
      // New providers go straight to setting up their listing.
      onSuccess: ({ user }) => router.push(user.role === "PROVIDER" ? "/dashboard" : "/"),
    }),
  );

  return (
    <AuthShell>
      <div className="w-full max-w-md space-y-6 auth-card">
        <div className="text-center">
          <h1 className="text-3xl text-brand-text">Create an account</h1>
          <p className="text-sm text-muted-foreground mt-1">Get started with Servo home services</p>
        </div>

        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <FormAlert message={registerUser.error?.message} />

          <fieldset>
            <legend className="text-sm font-medium leading-none mb-2">I want to</legend>
            <div className="grid grid-cols-2 gap-2">
              {roleOptions.map((option) => (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                    selectedRole === option.value
                      ? "border-brand-primary bg-brand-lavender/60 ring-4 ring-brand-primary/10"
                      : "border-input hover:bg-muted/50"
                  }`}
                >
                  <input type="radio" value={option.value} className="sr-only" {...register("role")} />
                  <span className="block font-medium">{option.title}</span>
                  <span className="block text-xs text-muted-foreground">{option.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormField
            id="name"
            label="Full Name"
            type="text"
            autoComplete="name"
            placeholder="John Doe"
            error={errors.name?.message}
            {...register("name")}
          />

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
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />

          <button
            type="submit"
            disabled={registerUser.isPending}
            className="w-full btn-brand"
          >
            {registerUser.isPending ? "Creating account…" : "Sign Up"}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            By signing up you agree to the{" "}
            <Link href="/terms" className="font-semibold text-brand-primary hover:underline">
              terms of service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-brand-primary hover:underline">
              privacy policy
            </Link>
            .
          </p>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
