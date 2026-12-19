import type { MetadataRoute } from "next";
import type { CategoryDto, SitemapDto } from "@servo/contracts";
import { apiFetch } from "@/lib/api-client";
import { SITE_URL } from "@/lib/site";

// Built when asked for, not at build time: the API isn't reachable while the image builds.
export const dynamic = "force-dynamic";

const STATIC_PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/services", priority: 0.9, changeFrequency: "daily" },
  { path: "/providers", priority: 0.9, changeFrequency: "daily" },
  { path: "/rooms", priority: 0.9, changeFrequency: "daily" },
  { path: "/rooms/guide", priority: 0.5, changeFrequency: "monthly" },
  { path: "/register", priority: 0.4, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.2, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = STATIC_PAGES.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    priority,
    changeFrequency,
  }));
  // Cached for an hour; without the API, the fixed pages are still listed.
  const [live, categories] = await Promise.all([
    apiFetch<SitemapDto>("/sitemap", { next: { revalidate: 3600 } }).catch(() => null),
    apiFetch<CategoryDto[]>("/categories", { next: { revalidate: 3600 } }).catch(() => []),
  ]);
  return [
    ...pages,
    ...categories
      .filter((c) => c.serviceCount > 0)
      .map((c) => ({
        url: `${SITE_URL}/services?category=${encodeURIComponent(c.slug)}`,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
    ...(live?.providers ?? []).map(({ id, updatedAt }) => ({
      url: `${SITE_URL}/providers/${id}`,
      lastModified: updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...(live?.rooms ?? []).map(({ id, updatedAt }) => ({
      url: `${SITE_URL}/rooms/${id}`,
      lastModified: updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
