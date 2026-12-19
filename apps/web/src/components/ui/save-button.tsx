"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import { cn } from "cn";
import { useCurrentUser } from "@/hooks/use-auth";
import { type SavedKind, useSavedIds, useToggleSaved } from "@/hooks/use-saved";

interface SaveButtonProps {
  kind: SavedKind;
  id: string;
  /** The pro's name or the room's title, for screen readers. */
  name: string;
  /** "icon": a round heart over a card; "labeled": a "Save" / "Saved" button on a page. */
  variant?: "icon" | "labeled";
  className?: string;
}

/** The heart: saves a pro or a room for later. Signed out, it leads to sign-in and back. */
export function SaveButton({ kind, id, name, variant = "icon", className }: SaveButtonProps) {
  const pathname = usePathname();
  const { data: user } = useCurrentUser();
  const ids = useSavedIds(Boolean(user));
  const toggle = useToggleSaved();
  const saved = ids.data?.[kind].includes(id) ?? false;

  const look =
    variant === "icon"
      ? "inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm hover:bg-white"
      : "inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50";
  const heart = <Heart className={cn("h-4.5 w-4.5", saved ? "fill-red-500 text-red-500" : "text-zinc-600")} aria-hidden />;

  if (!user) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={cn(look, className)} aria-label={`Sign in to save ${name}`}>
        {heart}
        {variant === "labeled" && "Save"}
      </Link>
    );
  }

  return (
    <span className={cn("relative inline-flex", className)}>
      <button
        type="button"
        className={look}
        aria-pressed={variant === "icon" ? saved : undefined}
        aria-label={variant === "icon" ? `Save ${name}` : undefined}
        disabled={ids.isPending}
        onClick={() => toggle.mutate({ kind, id, saved: !saved })}
      >
        {heart}
        {variant === "labeled" && (saved ? "Saved" : "Save")}
      </button>
      {toggle.isError && (
        <span
          role="alert"
          className="absolute right-0 top-full z-20 mt-1.5 w-56 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white shadow-lg"
        >
          {toggle.error.message}
        </span>
      )}
    </span>
  );
}
