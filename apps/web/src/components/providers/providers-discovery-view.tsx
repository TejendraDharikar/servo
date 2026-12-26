"use client";

import { useState } from "react";
import type { ProviderSort } from "@servo/contracts";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Filter,
  X,
  SlidersHorizontal,
  RotateCcw,
  Star,
  Check,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ProviderCard } from "../cards/provider-card";
import { CardGridSkeleton, ErrorState, LoadMoreButton } from "../catalog/result-states";
import { TrustFilterChips, TrustFilters } from "../catalog/search-trust-filters";
import { useCategories, useInfiniteProviders } from "@/hooks/use-catalog";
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
const PRICE_CEILING = 200;
const SORTS = new Set<string>(["rating", "reviews", "jobs", "price-asc"] satisfies ProviderSort[]);
const RATINGS = [0, 4.8, 4.9, 4.95];

/** A number from the address, if it's one of the slider's or list's values. */
function numberParam(value: string | null, ok: (n: number) => boolean): number | undefined {
  const n = Number(value);
  return value && Number.isFinite(n) && ok(n) ? n : undefined;
}

export function ProvidersDiscoveryView() {
  const searchParams = useSearchParams();

  // Every filter starts from the address, so a shared or bookmarked search opens as it was.
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("query") || "");
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("category") || "all");
  const [locationQuery, setLocationQuery] = useState(() => searchParams.get("location") || "");
  const [minRating, setMinRating] = useState<number>(
    () => numberParam(searchParams.get("minRating"), (n) => RATINGS.includes(n)) ?? 0,
  );
  const [maxPrice, setMaxPrice] = useState<number>(
    () => numberParam(searchParams.get("maxPrice"), (n) => n >= 70 && n < PRICE_CEILING) ?? PRICE_CEILING,
  );
  const [onlyVerified, setOnlyVerified] = useState<boolean>(() => searchParams.get("verified") === "1");
  const [sortBy, setSortBy] = useState<ProviderSort>(() => {
    const sort = searchParams.get("sort") ?? "";
    return SORTS.has(sort) ? (sort as ProviderSort) : "rating";
  });
  const [trust, setTrust] = useState(() => readTrustParams(searchParams));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const { data: categories = [] } = useCategories();

  // Typing shouldn't fire a request per keystroke.
  const debouncedQuery = useDebouncedValue(searchQuery.trim());
  const debouncedLocation = useDebouncedValue(locationQuery.trim());

  const providersQuery = useInfiniteProviders({
    query: debouncedQuery || undefined,
    category: selectedCategory !== "all" ? selectedCategory : undefined,
    location: debouncedLocation || undefined,
    maxPrice: maxPrice < PRICE_CEILING ? maxPrice : undefined,
    minRating: minRating > 0 ? minRating : undefined,
    verified: onlyVerified || undefined,
    sort: sortBy,
    ...trustQuery(trust),
  });
  useUrlFilters({
    query: debouncedQuery,
    category: selectedCategory !== "all" ? selectedCategory : undefined,
    location: debouncedLocation,
    maxPrice: maxPrice < PRICE_CEILING ? maxPrice : undefined,
    minRating: minRating > 0 ? minRating : undefined,
    verified: onlyVerified ? "1" : undefined,
    sort: sortBy !== "rating" ? sortBy : undefined,
    ...trustParams(trust),
  });
  const providers = providersQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const totalProviders = providersQuery.data?.pages[0]?.total ?? 0;

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "all" ||
    locationQuery.trim() !== "" ||
    minRating > 0 ||
    maxPrice < PRICE_CEILING ||
    onlyVerified ||
    hasTrustFilters(trust);

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setLocationQuery("");
    setMinRating(0);
    setMaxPrice(PRICE_CEILING);
    setOnlyVerified(false);
    setSortBy("rating");
    setTrust(NO_TRUST_FILTERS);
  };

  return (
    <div className="container mx-auto px-4 sm:px-8 max-w-7xl py-10 md:py-14">
      {/* Header section */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary mb-1">
          <ShieldCheck className="h-4 w-4" />
          <span>Verified Specialist Directory</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brand-text tracking-tight mb-2">
          Find trusted professionals near you.
        </h1>
        <p className="text-sm sm:text-base text-brand-muted max-w-2xl">
          Find electricians, plumbers, cleaners and other local pros. Compare their reviews, jobs done and starting prices.
        </p>
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
        {/* Search input */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search provider by name, profession, or specialty..."
            className="w-full rounded-xl border border-zinc-200/90 bg-white pl-10 pr-10 py-2.5 text-sm text-brand-text placeholder:text-zinc-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 shadow-2xs"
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

        {/* Controls */}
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
              onChange={(e) => setSortBy(e.target.value as ProviderSort)}
              className="rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 shadow-2xs"
            >
              <option value="rating">Highest Rating</option>
              <option value="reviews">Most Reviews</option>
              <option value="jobs">Most Completed Jobs</option>
              <option value="price-asc">Price: Low to High</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Indicators */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 mb-6 p-3 rounded-xl bg-brand-lavender/40 border border-brand-lavender-border text-xs text-brand-text">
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
              Specialty: {categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory}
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

          {minRating > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              {minRating}+ Stars
              <button type="button" onClick={() => setMinRating(0)} aria-label="Reset rating filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {onlyVerified && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              Verified Only
              <button type="button" onClick={() => setOnlyVerified(false)} aria-label="Reset verified filter">
                <X className="h-3 w-3 text-zinc-400 hover:text-zinc-600" />
              </button>
            </span>
          )}

          {maxPrice < PRICE_CEILING && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium border border-zinc-200 shadow-2xs">
              Starts under ${maxPrice}
              <button type="button" onClick={() => setMaxPrice(PRICE_CEILING)} aria-label="Reset price filter">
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
        <aside className="hidden lg:block lg:col-span-1 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs sticky top-24 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
            <h3 className="font-bold text-base text-brand-text flex items-center gap-2">
              <Filter className="h-4 w-4 text-brand-primary" />
              <span>Filter Providers</span>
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

          {/* Verification Toggle */}
          <div className="flex items-center justify-between">
            <label htmlFor="verified-toggle" className="text-xs font-semibold text-brand-text cursor-pointer flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-brand-primary" />
              <span>Verified Pros Only</span>
            </label>
            <input
              id="verified-toggle"
              type="checkbox"
              checked={onlyVerified}
              onChange={(e) => setOnlyVerified(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-primary cursor-pointer"
            />
          </div>

          {/* Trade Category Filter */}
          <div className="space-y-2.5 pt-4 border-t border-zinc-100">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
              Specialization
            </span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text focus:border-brand-primary focus:outline-none"
            >
              <option value="all">All Specializations</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range Slider */}
          <div className="space-y-3 pt-4 border-t border-zinc-100">
            <div className="flex items-center justify-between text-xs font-semibold text-brand-text">
              <span>Max Starting Rate</span>
              <span className="text-brand-primary font-bold">{maxPrice < PRICE_CEILING ? `$${maxPrice}` : "Any"}</span>
            </div>
            <input
              type="range"
              min="70"
              max={PRICE_CEILING}
              step="10"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-brand-primary cursor-pointer"
            />
            <div className="flex justify-between text-[12px] text-brand-muted">
              <span>$70</span>
              <span>$135</span>
              <span>$200+</span>
            </div>
          </div>

          {/* Rating Filter */}
          <div className="space-y-2.5 pt-4 border-t border-zinc-100">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
              Minimum Rating
            </span>
            <div className="space-y-1.5">
              {[
                { label: "Any Rating", val: 0 },
                { label: "4.8 & up", val: 4.8 },
                { label: "4.9 & up", val: 4.9 },
                { label: "4.95 & up", val: 4.95 },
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
              Location / Area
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

        {/* Results Grid */}
        <section className="lg:col-span-3">
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-brand-muted" aria-live="polite">
              {providersQuery.isPending ? (
                "Loading specialists…"
              ) : (
                <>
                  Showing <span className="font-bold text-brand-text">{providers.length}</span> of{" "}
                  <span className="font-bold text-brand-text">{totalProviders}</span>{" "}
                  {totalProviders === 1 ? "specialist" : "specialists"}
                </>
              )}
            </p>
          </div>

          {providersQuery.isPending ? (
            <CardGridSkeleton />
          ) : providersQuery.isError ? (
            <ErrorState message={providersQuery.error.message} onRetry={() => providersQuery.refetch()} />
          ) : providers.length > 0 ? (
            <div className={providersQuery.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
              <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {providers.map((provider) => (
                  <ProviderCard key={provider.id} provider={provider} />
                ))}
              </div>
              {providersQuery.hasNextPage && (
                <LoadMoreButton
                  onClick={() => providersQuery.fetchNextPage()}
                  loading={providersQuery.isFetchingNextPage}
                />
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-lavender text-brand-primary mb-4">
                <UserCheck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-brand-text mb-2">
                No specialists match your criteria
              </h3>
              <p className="text-sm text-brand-muted max-w-md mx-auto mb-6">
                Try loosening your filters, adjusting the maximum price, or resetting to view all available professionals.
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

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/40 backdrop-blur-xs">
          <div className="ml-auto w-full max-w-xs bg-white h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl animate-in slide-in-from-right">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
                <h3 className="font-bold text-base text-brand-text flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-brand-primary" />
                  <span>Filter Providers</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Verified Only */}
              <div className="flex items-center justify-between mb-5">
                <span className="text-xs font-semibold text-brand-text">Verified Pros Only</span>
                <input
                  type="checkbox"
                  checked={onlyVerified}
                  onChange={(e) => setOnlyVerified(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-primary"
                />
              </div>

              {/* Mobile Specialization */}
              <div className="space-y-2 mb-5">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
                  Specialization
                </span>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-brand-text"
                >
                  <option value="all">All Specializations</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mobile Price */}
              <div className="space-y-3 mb-5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Max Rate</span>
                  <span className="text-brand-primary font-bold">{maxPrice < PRICE_CEILING ? `$${maxPrice}` : "Any"}</span>
                </div>
                <input
                  type="range"
                  min="70"
                  max={PRICE_CEILING}
                  step="10"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-brand-primary cursor-pointer"
                />
              </div>

              {/* Mobile Location */}
              <div className="space-y-2 mb-5">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-muted block">
                  Location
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
