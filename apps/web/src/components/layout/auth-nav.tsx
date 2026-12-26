"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BedDouble, CalendarDays, Heart, Home, LayoutDashboard, LogOut, ShieldCheck, UserCircle2 } from "lucide-react";
import { useCurrentUser, useLogout } from "@/hooks/use-auth";
import { useUnreadMessages } from "@/hooks/use-messages";
import { NotificationBell } from "./notification-bell";

/** Unread messages waiting behind a link. */
function NavCount({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-5 text-white">
      <span className="sr-only">, unread messages: </span>
      {count > 99 ? "99+" : count}
    </span>
  );
}

interface AuthNavProps {
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}

export default function AuthNav({ variant, onNavigate }: AuthNavProps) {
  const router = useRouter();
  const { data: user, isPending } = useCurrentUser();
  const logout = useLogout();
  const unread = useUnreadMessages(Boolean(user)).data?.byArea;

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        onNavigate?.();
        router.push("/");
      },
    });
  };

  // Reserve space while the session loads to avoid the buttons flickering.
  if (isPending) {
    return <div className={variant === "desktop" ? "h-9 w-44" : "h-24"} aria-hidden />;
  }

  if (user) {
    const isProvider = user.role === "PROVIDER";
    const isAdmin = user.role === "ADMIN";

    if (variant === "desktop") {
      return (
        <>
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          )}
          {user.role === "CUSTOMER" && (
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text"
            >
              <CalendarDays className="h-4 w-4" />
              My bookings
              <NavCount count={unread?.bookings} />
            </Link>
          )}
          {isProvider && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text"
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
              <NavCount count={unread?.bookings} />
            </Link>
          )}
          {/* Any account can rent a room or host one. */}
          <Link href="/stays" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text">
            <BedDouble className="h-4 w-4" />
            Stays
            <NavCount count={unread?.stays} />
          </Link>
          <Link href="/hosting" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text">
            <Home className="h-4 w-4" />
            Hosting
            <NavCount count={unread?.hosting} />
          </Link>
          <NotificationBell />
          <Link
            href="/saved"
            title="Saved"
            className="inline-flex items-center rounded-lg p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text"
          >
            <Heart className="h-4.5 w-4.5" aria-hidden />
            <span className="sr-only">Saved</span>
          </Link>
          <Link
            href="/account"
            title="Account settings"
            className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-brand-text transition-colors hover:bg-zinc-100"
          >
            <UserCircle2 className="h-5 w-5 text-brand-primary" />
            {user.name.split(" ")[0]}
            {isProvider && (
              <span className="rounded-full bg-brand-lavender px-2 py-0.5 text-[12px] font-semibold text-brand-primary">
                Provider
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </>
      );
    }

    return (
      <>
        <p className="px-3 text-sm text-zinc-500">
          Signed in as <span className="font-semibold text-brand-text">{user.name}</span>
        </p>
        {isAdmin && (
          <Link
            href="/admin"
            onClick={onNavigate}
            className="w-full text-center rounded-lg bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover shadow-sm"
          >
            Admin
          </Link>
        )}
        {user.role === "CUSTOMER" && (
          <Link
            href="/bookings"
            onClick={onNavigate}
            className="w-full text-center rounded-lg bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover shadow-sm"
          >
            My bookings <NavCount count={unread?.bookings} />
          </Link>
        )}
        {isProvider && (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="w-full text-center rounded-lg bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover shadow-sm"
          >
            Dashboard <NavCount count={unread?.bookings} />
          </Link>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/stays"
            onClick={onNavigate}
            className="text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            My stays <NavCount count={unread?.stays} />
          </Link>
          <Link
            href="/hosting"
            onClick={onNavigate}
            className="text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Hosting <NavCount count={unread?.hosting} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/saved"
            onClick={onNavigate}
            className="text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Saved
          </Link>
          <Link
            href="/account"
            onClick={onNavigate}
            className="text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Account settings
          </Link>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={logout.isPending}
          className="w-full text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
        >
          Log out
        </button>
      </>
    );
  }

  if (variant === "desktop") {
    return (
      <>
        <Link
          href="/login"
          className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-text"
        >
          Log In
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-brand-primary-hover active:scale-95"
        >
          <span>Get Started</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        href="/login"
        onClick={onNavigate}
        className="w-full text-center rounded-lg border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
      >
        Log In
      </Link>
      <Link
        href="/register"
        onClick={onNavigate}
        className="w-full text-center rounded-lg bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover shadow-sm"
      >
        Get Started
      </Link>
    </>
  );
}
