"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Keeps the page's address in step with its filters, so a search can be shared or bookmarked
 * and Back returns to it. Replaces the address rather than adding history, so Back leaves the
 * page instead of undoing one filter at a time. Empty values are left out.
 */
export function useUrlFilters(values: Record<string, string | number | undefined>) {
  const router = useRouter();
  const pathname = usePathname();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();

  useEffect(() => {
    if (window.location.search.replace(/^\?/, "") === search) return;
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }, [router, pathname, search]);
}
