"use server";

import { updateTag } from "next/cache";
import { categoriesTag, providerTag } from "./cache-tags";

/**
 * Drops the cached copy of a provider's public profile, so the next visit shows a change
 * the user just made (a review, a profile or service edit) instead of a page up to 60 s old.
 * Callable by anyone, but all it does is make the next visit fetch fresh data.
 */
export async function refreshProviderPage(providerId: string): Promise<void> {
  if (typeof providerId !== "string" || !/^[\w-]{1,64}$/.test(providerId)) return;
  updateTag(providerTag(providerId));
}

/**
 * Drops the cached category list after an admin changes it, so the home page shows the change
 * at once instead of within 5 minutes. Callable by anyone, but it only makes the next visit fetch.
 */
export async function refreshCategories(): Promise<void> {
  updateTag(categoriesTag);
}
