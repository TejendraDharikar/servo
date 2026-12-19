/**
 * Where the site lives, for links that leave the page: the sitemap, robots.txt, canonical
 * links and link previews. Set NEXT_PUBLIC_SITE_URL (fixed at build time); on Vercel the
 * production domain is used when it isn't set.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/+$/, "");

export const SITE_NAME = "Servo";
export const SITE_DESCRIPTION =
  "Book trusted local pros for jobs around the home, or rent a spare room from a local host. Real reviews, prices up front.";

/** Vercel preview deployments must not end up in search results next to the real site. */
export const ALLOW_INDEXING = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

/** Pages only signed-in people use, or that only work from an emailed link. */
export const PRIVATE_PATHS = [
  "/account",
  "/admin",
  "/bookings",
  "/dashboard",
  "/hosting",
  "/stays",
  "/services/*/book",
  "/reset-password",
  "/confirm-email",
  "/unsubscribe",
  "/saved",
];

/** For a page's metadata: keep it out of search results. */
export const NO_INDEX = { index: false, follow: false } as const;

/** Trims text to a search-result-sized description, on a word boundary. */
export function snippet(text: string | null | undefined, max = 160): string | undefined {
  const clean = text?.replace(/\s+/g, " ").trim();
  if (!clean) return undefined;
  if (clean.length <= max) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", max - 1)).replace(/[,.;:!?-]+$/, "")}…`;
}
