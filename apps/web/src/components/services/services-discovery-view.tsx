"use client";

import { useState } from "react";
import type { ServiceSort } from "@servo/contracts";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Filter,
  X,
  SlidersHorizontal,
  RotateCcw,
  Star,
  Check,
  Paintbrush,
  Sparkles,
  Wrench,
} from "lucide-react";
import { PageHero } from "@/components/visual/page-hero";
import { ServiceCard } from "../cards/service-card";
import { CardGridSkeleton, ErrorState, LoadMoreButton } from "../catalog/result-states";
import { TrustFilterChips, TrustFilters } from "../catalog/search-trust-filters";
import { useCategories, useInfiniteServices } from "@/hooks/use-catalog";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlFilters } from "@/hooks/use-url-filters";
import {
  NO_TRUST_FILTERS,
  hasTrustFilters,
  readTrustParams,
  trustParams,
  trustQuery,
} from "@/lib/search-filters";

/** The slider's top value means "no price limit". */
const PRICE_CEILING = 250;

const SORT_OPTIONS: { value: ServiceSort; label: string }[] = [
  { value: "rating", label: "Highest Rated" },
  { value: "popular", label: "Most Reviewed" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "newest", label: "Newest" },
  { value: "soonest", label: "Soonest available" },
];
const SORTS = new Set<string>(SORT_OPTIONS.map((o) => o.value));
const RATINGS = [0, 4.5, 4.8, 4.9];

/** A number from the address, if it's one of the slider's or list's values. */
function numberParam(value: string | null, ok: (n: number) => boolean): number | undefined {
  const n = Number(value);
  return value && Number.isFinite(n) && ok(n) ? n : undefined;
}

export function ServicesDiscoveryView() {
  const searchParams = useSearchParams();

  // Every filter starts from the address, so a shared or bookmarked search opens as it was.
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("query") || "");
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("category") || "all");
  const [locationQuery, setLocationQuery] = useState(() => searchParams.get("location") || "");
  const [maxPrice, setMaxPrice] = useState<number>(
    () => numberParam(searchParams.get("maxPrice"), (n) => n >= 50 && n < PRICE_CEILING) ?? PRICE_CEILING,
  );
  const [minRating, setMinRating] = useState<number>(
    () => numberParam(searchParams.get("minRating"), (n) => RATINGS.includes(n)) ?? 0,
  );
  const [sortBy, setSortBy] = useState<ServiceSort>(() => {
    const sort = searchParams.get("sort") ?? "";
    return SORTS.has(sort) ? (sort as ServiceSort) : "rating";
  });
  const [trust, setTrust] = useState(() => readTrustParams(searchParams));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const { data: categories = [] } = useCategories();

  // Typing shouldn't fire a request per keystroke.
  const debouncedQuery = useDebouncedValue(searchQuery.trim());
  const debouncedLocation = useDebouncedValue(locationQuery.trim());

  const servicesQuery = useInfiniteServices({
    query: debouncedQuery || undefined,
    category: selectedCategory !== "all" ? selectedCategory : undefined,
    location: debouncedLocation || undefined,
    maxPrice: maxPrice < PRICE_CEILING ? maxPrice : undefined,
    minRating: minRating > 0 ? minRating : undefined,
    sort: sortBy,
    ...trustQuery(trust),
  });
  useUrlFilters({
    query: debouncedQuery,
    category: selectedCategory !== "all" ? selectedCategory : undefined,
    location: debouncedLocation,
    maxPrice: maxPrice < PRICE_CEILING ? maxPrice : undefined,
    minRating: minRating > 0 ? minRating : undefined,
    sort: sortBy !== "rating" ? sortBy : undefined,
    ...trustParams(trust),
  });
  const services = servicesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const totalServices = servicesQuery.data?.pages[0]?.total ?? 0;

  // Check if filters are active
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "all" ||
    locationQuery.trim() !== "" ||
    maxPrice < PRICE_CEILING ||
    minRating > 0 ||
    hasTrustFilters(trust);

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setLocationQuery("");
    setMaxPrice(PRICE_CEILING);
    setMinRating(0);
    setSortBy("rating");
    setTrust(NO_TRUST_FILTERS);
  };

  return (
    <div className="container mx-auto px-4 sm:px-8 max-w-7xl py-10 md:py-14">
      <PageHero
        eyebrow="Service marketplace"
        title="Find the right service"
        accent="for your home."
        description="Browse local home services, with prices shown up front and reviews from real customers."
        icons={[Wrench, Sparkles, Paintbrush]}
      />

      {/* Search & Mobile Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
        {/* Search input */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search service name, trade, or keywords..."
            className="w-full rounded-2xl border border-zinc-200/90 bg-white pl-10 pr-10 py-3 text-sm text-brand-text placeholder:text-zinc-400 shadow-[0_12px_32px_-20px_rgb(96_65_165/0.45)] transition-shadow focus:border-brand-primary focus:outline-none focus:ring-4 focus:ring-brand-primary/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Sort & Mobile Filter Toggle */}
        <div className="flex items-center gap-3">
          {/* Mobile Filter Button */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-brand-text hover:bg-zinc-50 shadow-2xs"
          >
            <SlidersHorizontal className="h-4 w-4 text-brand-primary" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-primary text-[12px] font-bold text-white">
                !
              </span>
            )}
          </button>

          {/* Sort selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-brand-muted hidden sm:inline">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ServiceSort)}
              className="rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 shadow-2xs"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Horizontal Category Chips */}
      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pt-1 pb-4 mb-5 scrollbar-none" aria-label="Category Filters">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
            selectedCategory === "all"
              ? "bg-gradient-to-r from-brand-primary to-[#8b5cf6] text-white shadow-md shadow-brand-primary/30"
              : "bg-white text-zinc-700 border border-zinc-200 hover:-translate-y-0.5 hover:border-brand-primary/40 hover:bg-brand-lavender/30"
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.slug)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              selectedCategory === cat.slug
                ? "bg-gradient-to-r from-brand-primary to-[#8b5cf6] text-white shadow-md shadow-brand-primary/30"
                : "bg-white text-zinc-700 border border-zinc-200 hover:-translate-y-0.5 hover:border-brand-primary/40 hover:bg-brand-lavender/30"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Active Filter Indicators */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 mb-6 p-3 rounded-2xl bg-brand-lavender/40 border border-brand-lavender-border text-xs text-brand-text">
          <span className="font-semibold text-brand-primary">Active Filters:</span>

          {searchQuery && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              &ldquo;{searchQuery}&rdquo;
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Remove search filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {selectedCategory !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              Category: {categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory}
              <button type="button" onClick={() => setSelectedCategory("all")} aria-label="Remove category filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {locationQuery.trim() && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              Area: {locationQuery.trim()}
              <button type="button" onClick={() => setLocationQuery("")} aria-label="Remove location filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {maxPrice < PRICE_CEILING && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              Under ${maxPrice}
              <button type="button" onClick={() => setMaxPrice(PRICE_CEILING)} aria-label="Reset price filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {minRating > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              {minRating}+ Stars
              <button type="button" onClick={() => setMinRating(0)} aria-label="Reset rating filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          <TrustFilterChips value={trust} onChange={setTrust} />

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1 font-bold text-brand-primary hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset All</span>
          </button>
        </div>
      )}

      {/* Main Grid with Sidebar on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-1 rounded-3xl border border-white bg-white/85 p-6 shadow-[0_24px_48px_-32px_rgb(96_65_165/0.4)] backdrop-blur sticky top-24 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
            <h3 className="font-bold text-base text-brand-text flex items-center gap-2">
              <Filter className="h-4 w-4 text-brand-primary" />
              <span>Filter Options</span>
            </h3>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-brand-primary hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Price Range Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-brand-text">
              <span>Max Starting Price</span>
              <span className="text-brand-primary font-bold">{maxPrice < PRICE_CEILING ? `$${maxPrice}` : "Any"}</span>
            </div>
            <input
              type="range"
              min="50"
              max={PRICE_CEILING}
              step="10"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-brand-primary cursor-pointer"
            />
            <div className="flex justify-between text-[12px] text-brand-muted">
              <span>$50</span>
              <span>$150</span>
              <span>$250+</span>
            </div>
          </div>

          {/* Minimum Rating */}
          <div className="space-y-2.5 pt-4 border-t border-zinc-100">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
              Customer Rating
            </span>
            <div className="space-y-1.5">
              {[
                { label: "Any Rating", val: 0 },
                { label: "4.5 & up", val: 4.5 },
                { label: "4.8 & up", val: 4.8 },
                { label: "4.9 & up", val: 4.9 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setMinRating(opt.val)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    minRating === opt.val
                      ? "bg-brand-lavender text-brand-primary font-bold"
                      : "text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Star className={`h-3.5 w-3.5 ${opt.val > 0 ? "fill-amber-400 text-amber-400" : "text-zinc-400"}`} />
                    {opt.label}
                  </span>
                  {minRating === opt.val && <Check className="h-3.5 w-3.5 text-brand-primary" />}
                </button>
              ))}
            </div>
          </div>

          {/* Location Area Filter */}
          <div className="space-y-2.5 pt-4 border-t border-zinc-100">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
              Service Area
            </span>
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="City or neighborhood"
              className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text placeholder:text-zinc-400 focus:border-brand-primary focus:outline-none"
            />
          </div>

          <TrustFilters value={trust} onChange={setTrust} idPrefix="desktop" variant="sidebar" />
        </aside>

        {/* Results Area */}
        <section className="lg:col-span-3">
          {/* Results count header */}
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-brand-muted" aria-live="polite">
              {servicesQuery.isPending ? (
                "Loading services…"
              ) : (
                <>
                  Showing <span className="font-bold text-brand-text">{services.length}</span> of{" "}
                  <span className="font-bold text-brand-text">{totalServices}</span>{" "}
                  {totalServices === 1 ? "service" : "services"}
                </>
              )}
            </p>
          </div>

          {/* Service Cards Grid, loading, error or empty state */}
          {servicesQuery.isPending ? (
            <CardGridSkeleton />
          ) : servicesQuery.isError ? (
            <ErrorState message={servicesQuery.error.message} onRetry={() => servicesQuery.refetch()} />
          ) : services.length > 0 ? (
            <div className={servicesQuery.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
              <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {services.map((service) => (
                  <ServiceCard key={service.id} service={service} />
                ))}
              </div>
              {servicesQuery.hasNextPage && (
                <LoadMoreButton
                  onClick={() => servicesQuery.fetchNextPage()}
                  loading={servicesQuery.isFetchingNextPage}
                />
              )}
            </div>
          ) : (
            /* Clean Empty State */
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-lavender text-brand-primary mb-4">
                <Search className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-brand-text mb-2">
                No matching services found
              </h3>
              <p className="text-sm text-brand-muted max-w-md mx-auto mb-6">
                We couldn&apos;t find any services matching your current search or filter criteria. Try expanding your search or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-primary-hover active:scale-95 transition-all"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset All Filters</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Mobile Filters Slide-over / Modal */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/40 backdrop-blur-xs">
          <div className="ml-auto w-full max-w-xs bg-white h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl animate-in slide-in-from-right">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
                <h3 className="font-bold text-base text-brand-text flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-brand-primary" />
                  <span>Filters</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Mobile Price */}
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Max Price</span>
                  <span className="text-brand-primary font-bold">{maxPrice < PRICE_CEILING ? `$${maxPrice}` : "Any"}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max={PRICE_CEILING}
                  step="10"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-brand-primary cursor-pointer"
                />
              </div>

              {/* Mobile Rating */}
              <div className="space-y-2 mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
                  Minimum Rating
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {RATINGS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMinRating(val)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border text-center ${
                        minRating === val
                          ? "bg-brand-primary text-white border-brand-primary"
                          : "bg-white text-zinc-700 border-zinc-200"
                      }`}
                    >
                      {val === 0 ? "Any" : `${val}+ Stars`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Location */}
              <div className="space-y-2 mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
                  Service Area
                </span>
                <input
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="City or neighborhood"
                  className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text placeholder:text-zinc-400"
                />
              </div>

              <TrustFilters value={trust} onChange={setTrust} idPrefix="mobile" variant="drawer" />
            </div>

            {/* Mobile Footer Actions */}
            <div className="border-t border-zinc-100 pt-4 flex gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex-1 rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white hover:bg-brand-primary-hover shadow-sm"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
