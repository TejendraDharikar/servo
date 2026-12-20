"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BedDouble, MapPin, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { ListingSort, RoomType, StayType } from "@servo/contracts";
import { CardGridSkeleton, ErrorState, LoadMoreButton } from "@/components/catalog/result-states";
import { RoomCard } from "@/components/rentals/room-card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInfiniteRooms } from "@/hooks/use-rentals";
import { ROOM_TYPE_LABEL } from "@/lib/rentals";

const STAY_OPTIONS: { value: StayType | "all"; label: string }[] = [
  { value: "all", label: "Any stay" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "NIGHTLY", label: "Nightly" },
];

const SORT_OPTIONS: { value: ListingSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
];

const controlClass =
  "w-full rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 text-sm text-brand-text shadow-2xs focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20";

export function RoomsDiscoveryView() {
  const searchParams = useSearchParams();
  const [area, setArea] = useState(searchParams.get("area") ?? "");
  const [stayType, setStayType] = useState<StayType | "all">(() => {
    const fromUrl = searchParams.get("stayType");
    return fromUrl === "MONTHLY" || fromUrl === "NIGHTLY" ? fromUrl : "all";
  });
  const [roomType, setRoomType] = useState<RoomType | "all">("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [furnishedOnly, setFurnishedOnly] = useState(false);
  const [sort, setSort] = useState<ListingSort>("newest");
  // Phones show only the area search until "Filters" is tapped; bigger screens show them all.
  const [filtersOpen, setFiltersOpen] = useState(() => searchParams.has("stayType"));

  const debouncedArea = useDebouncedValue(area.trim());
  const debouncedMaxPrice = useDebouncedValue(maxPrice.trim());

  const roomsQuery = useInfiniteRooms({
    area: debouncedArea || undefined,
    stayType: stayType === "all" ? undefined : stayType,
    roomType: roomType === "all" ? undefined : roomType,
    maxPrice: debouncedMaxPrice && Number(debouncedMaxPrice) > 0 ? Number(debouncedMaxPrice) : undefined,
    moveIn: moveIn || undefined,
    furnished: furnishedOnly ? true : undefined,
    sort,
  });
  const rooms = roomsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = roomsQuery.data?.pages[0]?.total ?? 0;

  const hasFilters =
    area.trim() !== "" || stayType !== "all" || roomType !== "all" || maxPrice !== "" || moveIn !== "" || furnishedOnly;
  const otherFilters = [stayType !== "all", roomType !== "all", maxPrice !== "", moveIn !== "", furnishedOnly, sort !== "newest"].filter(
    Boolean,
  ).length;
  const more = filtersOpen ? "" : "hidden sm:block";
  const reset = () => {
    setArea("");
    setStayType("all");
    setRoomType("all");
    setMaxPrice("");
    setMoveIn("");
    setFurnishedOnly(false);
  };

  return (
    <div className="container mx-auto max-w-7xl px-4 py-10 sm:px-8 md:py-14">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Rooms</span>
          <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-brand-text sm:text-4xl">
            Find a room to rent.
          </h1>
          <p className="max-w-2xl text-sm text-brand-muted sm:text-base">
            Spare rooms from people in your area, by the month or by the night. The exact address is shared once the
            host accepts your request.
          </p>
        </div>
        <Link
          href="/hosting"
          className="shrink-0 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-brand-text shadow-2xs hover:bg-zinc-50"
        >
          Have a spare room? Host it
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative lg:col-span-2">
          <span className="sr-only">Area</span>
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Area or city"
            className={`${controlClass} pl-9`}
          />
        </label>
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="room-filters"
          onClick={() => setFiltersOpen((open) => !open)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 text-sm font-semibold text-brand-text shadow-2xs hover:bg-zinc-50 sm:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {filtersOpen ? "Hide filters" : "Filters"}
          {otherFilters > 0 && (
            <span className="rounded-full bg-brand-primary px-1.5 text-xs text-white">{otherFilters}</span>
          )}
        </button>
        <label id="room-filters" className={more}>
          <span className="sr-only">Room type</span>
          <select value={roomType} onChange={(e) => setRoomType(e.target.value as RoomType | "all")} className={controlClass}>
            <option value="all">Any room type</option>
            {Object.entries(ROOM_TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={more}>
          <span className="sr-only">Maximum price</span>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max price (USD)"
            className={controlClass}
          />
        </label>
        <label className={more}>
          <span className="sr-only">Move-in date</span>
          <input
            type="date"
            value={moveIn}
            onChange={(e) => setMoveIn(e.target.value)}
            title="Available by"
            className={controlClass}
          />
        </label>
        <label className={more}>
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as ListingSort)} className={controlClass}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className={`${filtersOpen ? "flex" : "hidden sm:flex"} flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6`}>
          {STAY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={stayType === option.value}
              onClick={() => setStayType(option.value)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                stayType === option.value
                  ? "bg-brand-primary text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {option.label}
            </button>
          ))}
          <label className="ml-1 inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
            <input
              type="checkbox"
              checked={furnishedOnly}
              onChange={(e) => setFurnishedOnly(e.target.checked)}
              className="h-4 w-4 accent-brand-primary"
            />
            Furnished only
          </label>
          {hasFilters && (
            <button
              type="button"
              onClick={reset}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {roomsQuery.isPending ? (
        <CardGridSkeleton />
      ) : roomsQuery.isError ? (
        <ErrorState message={roomsQuery.error.message} onRetry={() => roomsQuery.refetch()} />
      ) : total === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-12 text-center">
          <BedDouble className="mx-auto mb-3 h-8 w-8 text-zinc-300" />
          <h2 className="mb-1 font-bold">No rooms match</h2>
          <p className="text-sm text-brand-muted">Try a wider area, a later move-in date or a higher price.</p>
        </div>
      ) : (
        <>
          <p className="mb-4 text-xs text-brand-muted" aria-live="polite">
            {total} {total === 1 ? "room" : "rooms"}
          </p>
          <div
            className={`stagger grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 ${
              roomsQuery.isPlaceholderData ? "opacity-60 transition-opacity" : ""
            }`}
          >
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
          {roomsQuery.hasNextPage && (
            <LoadMoreButton onClick={() => roomsQuery.fetchNextPage()} loading={roomsQuery.isFetchingNextPage} />
          )}
        </>
      )}
    </div>
  );
}
