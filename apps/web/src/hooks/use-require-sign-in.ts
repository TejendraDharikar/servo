"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCurrentUser } from "./use-auth";

/**
 * Sends signed-out visitors to /login, returning them here afterwards.
 * `user` is undefined while loading or redirecting.
 */
export function useRequireSignIn() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useCurrentUser();
  const signedOut = !query.isPending && !query.isError && !query.data;

  useEffect(() => {
    if (!signedOut) return;
    const search = searchParams.toString();
    const here = search ? `${pathname}?${search}` : pathname;
    router.replace(`/login?next=${encodeURIComponent(here)}`);
  }, [signedOut, pathname, searchParams, router]);

  return {
    user: query.data ?? undefined,
    isLoading: query.isPending || signedOut,
    isError: query.isError,
  };
}
