"use client";

import { use } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  ArrowLeft,
  BadgeCheck,
  BedDouble,
  CalendarDays,
  Lock,
  MapPin,
  ScrollText,
  ShieldCheck,
  Sofa,
  Wallet,
} from "lucide-react";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { RequestStayForm } from "@/components/rentals/request-stay-form";
import { ReportRoom } from "@/components/rentals/report-room";
import { RoomReviews } from "@/components/rentals/room-reviews";
import { RoomRating } from "@/components/rentals/stay-reviews";
import { RoomGallery } from "@/components/rentals/room-gallery";
import { SaveButton } from "@/components/ui/save-button";
import { MobileActionBar } from "@/components/ui/mobile-action-bar";
import { useCurrentUser } from "@/hooks/use-auth";
import { useHostProfile, useRoom } from "@/hooks/use-rentals";
import { ApiError } from "@/lib/api-client";
import { formatMonthYear, formatPrice } from "@/lib/format";
import {
  RENTING_GUIDE_HREF,
  ROOM_TYPE_LABEL,
  STAY_TYPE_LABEL,
  depositInRent,
  formatDay,
  perUnit,
  stayLength,
  todayLocal,
} from "@/lib/rentals";
import { Scene } from "@/components/visual/scene";
import { IconCube } from "@/components/visual/icon-cube";

const barButton =
  "shrink-0 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover";

export default function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-6xl">
      <Room id={id} />
    </PageShell>
  );
}

function Room({ id }: { id: string }) {
  const pathname = usePathname();
  const roomQuery = useRoom(id);
  const { data: user, isPending: userPending } = useCurrentUser();
  const { data: hostProfile } = useHostProfile(Boolean(user));

  if (roomQuery.isPending) return <CenteredSpinner />;
  if (roomQuery.isError) {
    const missing = roomQuery.error instanceof ApiError && roomQuery.error.status === 404;
    return (
      <div className="py-16 text-center">
        <h1 className="mb-2 text-2xl font-extrabold">{missing ? "Room not found" : "Couldn't load this room"}</h1>
        <p className="mb-6 text-sm text-brand-muted">
          {missing ? "It may have been taken down by the host." : roomQuery.error.message}
        </p>
        <Link href="/rooms" className="font-semibold text-brand-primary hover:underline">
          Browse rooms
        </Link>
      </div>
    );
  }

  const room = roomQuery.data;
  const isOwnRoom = hostProfile?.id === room.host.id;
  const availableNow = room.availableFrom <= todayLocal();

  return (
    <div className="space-y-6">
      <Link
        href="/rooms"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        All rooms
      </Link>

      {room.takenDown && (
        <p role="status" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Servo has taken this room down, so renters can&apos;t see it. The reason is on your{" "}
          <Link href="/hosting" className="font-semibold underline">
            hosting page
          </Link>
          .
        </p>
      )}
      {!room.isActive && !room.takenDown && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          This room is hidden. Only you can see it until you show it again.
        </p>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <RoomGallery photos={room.photos} title={room.title} />

          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-brand-lavender px-2.5 py-1 text-brand-primary">{STAY_TYPE_LABEL[room.stayType]}</span>
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">{ROOM_TYPE_LABEL[room.roomType]}</span>
              <SaveButton kind="rooms" id={room.id} name={room.title} variant="labeled" className="ml-auto" />
            </div>
            <h1 className="mb-2 text-3xl font-extrabold tracking-tight">{room.title}</h1>
            <p className="flex flex-wrap items-center gap-3 text-sm text-brand-muted">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {room.area}
              </span>
              <RoomRating rating={room.rating} reviewsCount={room.reviewsCount} />
            </p>
          </div>

          <Scene enter="stand">
            <dl className="group grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/80 bg-white p-6 text-sm shadow-xs sm:grid-cols-2">
              <Fact icon={CalendarDays} label="Available">
                {availableNow ? "Now" : `From ${formatDay(room.availableFrom)}`}
              </Fact>
              <Fact icon={BedDouble} label="Minimum stay">
                {stayLength(room.stayType, room.minStay)}
              </Fact>
              <Fact icon={Wallet} label="Deposit">
                {room.deposit === null || room.deposit === 0 ? "None" : formatPrice(room.deposit)}
                {room.deposit !== null && depositInRent(room.deposit, room.price, room.stayType) && (
                  <span className="block text-xs font-normal text-brand-muted">
                    {depositInRent(room.deposit, room.price, room.stayType)}, paid to the host
                  </span>
                )}
              </Fact>
              <Fact icon={Sofa} label="Furnishing">
                {room.furnished ? "Furnished" : "Unfurnished"}
              </Fact>
            </dl>
          </Scene>

          <section className="reveal rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs">
            <h2 className="mb-3 text-base font-bold">About the room</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700">{room.description}</p>
            {room.houseRules && (
              <>
                <h3 className="mb-2 mt-6 inline-flex items-center gap-1.5 text-sm font-bold">
                  <ScrollText className="h-4 w-4 text-zinc-400" /> House rules
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700">{room.houseRules}</p>
              </>
            )}
          </section>

          <section className="reveal rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs" aria-labelledby="host-heading">
            <h2 id="host-heading" className="mb-3 flex flex-wrap items-center gap-2 text-base font-bold">
              Hosted by {room.host.name}
              {room.host.isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" /> Verified host
                </span>
              ) : (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[12px] font-semibold text-zinc-600">
                  Not verified yet
                </span>
              )}
            </h2>
            <p className="mb-3 whitespace-pre-line text-sm leading-relaxed text-zinc-700">{room.host.about}</p>
            <p className="text-xs text-brand-muted">
              On Servo since {formatMonthYear(room.host.memberSince)}
              {room.host.reviewsCount > 0 &&
                ` · ${room.host.rating.toFixed(1)} from ${room.host.reviewsCount} ${
                  room.host.reviewsCount === 1 ? "review" : "reviews"
                } across their rooms`}
            </p>
          </section>

          <RoomReviews roomId={room.id} total={room.reviewsCount} />
        </div>

        <aside id="request" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
            <p className="mb-5">
              <span className="text-2xl font-bold">{formatPrice(room.price)}</span>
              <span className="text-sm text-brand-muted">{perUnit(room.stayType)}</span>
            </p>
            {userPending ? (
              <CenteredSpinner />
            ) : isOwnRoom ? (
              <div className="space-y-3 text-sm">
                <p className="text-brand-muted">This is your room.</p>
                <Link
                  href={`/hosting/listings/${room.id}/edit`}
                  className="block rounded-xl bg-brand-primary px-5 py-2.5 text-center font-semibold text-white hover:bg-brand-primary-hover"
                >
                  Edit room
                </Link>
              </div>
            ) : !user ? (
              <div className="space-y-3 text-sm">
                <p className="text-brand-muted">Sign in to ask the host for your dates.</p>
                <Link
                  href={`/login?next=${encodeURIComponent(pathname)}`}
                  className="block rounded-xl bg-brand-primary px-5 py-2.5 text-center font-semibold text-white hover:bg-brand-primary-hover"
                >
                  Sign in to request
                </Link>
              </div>
            ) : room.isActive && !room.takenDown ? (
              <RequestStayForm room={room} />
            ) : null}
          </div>

          <ul className="mt-4 space-y-2 px-1 text-xs text-brand-muted">
            <li className="flex gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              The exact address and the host&apos;s phone number are shared once they accept.
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Never pay a deposit before you&apos;ve seen the room and met the host.
            </li>
            <li className="flex gap-2">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Put the terms in writing before you pay.{" "}
                <Link href={RENTING_GUIDE_HREF} className="font-semibold text-brand-primary hover:underline">
                  Deposits and agreements
                </Link>
              </span>
            </li>
          </ul>
          {!isOwnRoom && room.isActive && !userPending && (
            <div className="mt-4 px-1">
              <ReportRoom roomId={room.id} signedIn={Boolean(user)} alreadyReported={room.reportedByMe ?? false} />
            </div>
          )}
        </aside>
      </div>

      {!userPending && (isOwnRoom || (room.isActive && !room.takenDown)) && (
        <MobileActionBar targetId="request">
          <p>
            <span className="text-xl font-bold">{formatPrice(room.price)}</span>
            <span className="text-sm text-brand-muted">{perUnit(room.stayType)}</span>
          </p>
          {isOwnRoom ? (
            <Link href={`/hosting/listings/${room.id}/edit`} className={barButton}>
              Edit room
            </Link>
          ) : !user ? (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={barButton}>
              Sign in to request
            </Link>
          ) : (
            <a href="#request" className={barButton}>
              Ask for your dates
            </a>
          )}
        </MobileActionBar>
      )}
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <IconCube size="sm">
        <Icon className="h-4 w-4" />
      </IconCube>
      <div>
        <dt className="text-xs text-brand-muted">{label}</dt>
        <dd className="font-medium text-brand-text">{children}</dd>
      </div>
    </div>
  );
}
