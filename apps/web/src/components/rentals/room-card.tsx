import Link from "next/link";
import { BadgeCheck, CalendarDays, MapPin, Sofa } from "lucide-react";
import type { RoomListingDto } from "@servo/contracts";
import { RemoteImage } from "@/components/ui/remote-image";
import { SaveButton } from "@/components/ui/save-button";
import { RoomRating } from "./stay-reviews";
import { formatPrice } from "@/lib/format";
import { ROOM_TYPE_LABEL, STAY_TYPE_LABEL, formatDay, perUnit, stayLength, todayLocal } from "@/lib/rentals";

export function RoomCard({ room }: { room: RoomListingDto }) {
  const availableNow = room.availableFrom <= todayLocal();

  return (
    <article
      data-tilt="5"
      className="group tilt-glare glow-border relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm lift hover:border-brand-primary/40"
    >
      <div className="zoom-on-hover relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
        <RemoteImage
          src={room.photoUrl}
          alt={room.title}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <span className="rounded-full border border-brand-lavender-border bg-white/95 px-2.5 py-1 text-xs font-semibold text-brand-primary shadow-sm">
            {STAY_TYPE_LABEL[room.stayType]}
          </span>
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-zinc-700 shadow-sm">
            {ROOM_TYPE_LABEL[room.roomType]}
          </span>
        </div>
        {/* Above the title link, which covers the whole card. */}
        <SaveButton kind="rooms" id={room.id} name={room.title} className="absolute right-3 top-3 z-10" />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-1.5">
          <RoomRating rating={room.rating} reviewsCount={room.reviewsCount} />
        </div>
        <h3 className="mb-1.5 line-clamp-1 text-base font-semibold text-brand-text group-hover:text-brand-primary">
          <Link href={`/rooms/${room.id}`} className="after:absolute after:inset-0">
            {room.title}
          </Link>
        </h3>
        <p className="mb-4 line-clamp-2 flex-1 text-xs leading-relaxed text-brand-muted">{room.description}</p>

        <div className="mb-4 space-y-1.5 border-t border-zinc-100 pt-3 text-xs text-brand-muted">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-zinc-400" />
            {room.area}
          </div>
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-zinc-400" />
            {availableNow ? "Available now" : `From ${formatDay(room.availableFrom)}`} · min{" "}
            {stayLength(room.stayType, room.minStay)}
          </div>
          <div className="flex items-center gap-1.5">
            <Sofa className="h-3.5 w-3.5 text-zinc-400" />
            {room.furnished ? "Furnished" : "Unfurnished"}
          </div>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <span className="text-lg font-bold text-brand-text">{formatPrice(room.price)}</span>
            <span className="text-xs text-brand-muted">{perUnit(room.stayType)}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-brand-muted">
            {room.host.isVerified && <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" aria-label="Verified host" />}
            {room.host.name}
          </span>
        </div>
      </div>
    </article>
  );
}
