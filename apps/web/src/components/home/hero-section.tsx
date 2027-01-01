"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BedDouble, CalendarCheck, KeyRound, MapPin, Search, Star, Wrench } from "lucide-react";
import type { HighlightsDto } from "@servo/contracts";
import { Neighborhood } from "@/components/visual/neighborhood";
import { SplitWords } from "@/components/visual/split-words";

type Mode = "services" | "rooms";

/** What people come to Servo for: both sides of the marketplace, in one rotating line. */
const ROTATING = ["cleaner", "plumber", "electrician", "room for the month", "painter", "place for the night"];

const PILLS: Record<Mode, { label: string; href: string }[]> = {
  services: [
    { label: "Deep cleaning", href: "/services?category=cleaning" },
    { label: "Plumbing", href: "/services?category=plumbing" },
    { label: "Electrical", href: "/services?category=electrical" },
    { label: "Moving help", href: "/services?category=moving" },
  ],
  rooms: [
    { label: "Monthly rooms", href: "/rooms?stayType=MONTHLY" },
    { label: "Nightly stays", href: "/rooms?stayType=NIGHTLY" },
    { label: "Become a host", href: "/hosting" },
  ],
};

const photo = (id: string, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia(MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(MOTION_QUERY).matches,
    () => false,
  );
}

/** Counts up to `target` once, easing out. Shows the final number straight away with reduced motion. */
function CountUp({ target, decimals = 0 }: { target: number; decimals?: number }) {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (reduced || started.current) return;
    started.current = true;
    const duration = 1400;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);
  const shown = reduced ? target : value;
  return <>{shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

function RotatingWord() {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROTATING.length), 2400);
    return () => clearInterval(timer);
  }, [reduced]);
  return (
    <span className="relative inline-block pb-1 text-brand-primary">
      <span className="sr-only">{ROTATING.join(", ")}</span>
      <span key={ROTATING[index]} aria-hidden className="hero-word text-gradient inline-block">
        {ROTATING[index]}
      </span>
      <svg
        aria-hidden
        viewBox="0 0 300 14"
        preserveAspectRatio="none"
        className="hero-squiggle absolute -bottom-2 left-0 h-3 w-full text-amber-400"
      >
        <path d="M2 9 C 50 2, 100 13, 150 7 S 250 2, 298 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function HeroSection({ highlights }: { highlights: HighlightsDto | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("services");
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState("");
  const [stayType, setStayType] = useState<"" | "MONTHLY" | "NIGHTLY">("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (mode === "services") {
      if (what.trim()) params.set("query", what.trim());
      if (where.trim()) params.set("location", where.trim());
      router.push(`/services?${params.toString()}`);
    } else {
      if (where.trim()) params.set("area", where.trim());
      if (stayType) params.set("stayType", stayType);
      router.push(`/rooms?${params.toString()}`);
    }
  };

  const stats = highlights
    ? [
        highlights.providersCount > 0 && { key: "pros", value: highlights.providersCount, label: "local pros" },
        highlights.roomsCount > 0 && { key: "rooms", value: highlights.roomsCount, label: "rooms to rent" },
        highlights.completedJobs > 0 && { key: "jobs", value: highlights.completedJobs, label: "jobs done" },
      ].filter((s): s is { key: string; value: number; label: string } => Boolean(s))
    : [];
  const rated = highlights && highlights.reviewsCount > 0 ? highlights : null;

  return (
    <section className="relative isolate overflow-hidden border-b border-zinc-200/60 bg-brand-bg">
      {/* A little neighbourhood at work behind everything, with soft drifting colour. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-blob absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-brand-lavender opacity-90 blur-3xl" />
        <div className="hero-blob hero-blob-2 absolute -right-40 top-24 h-[460px] w-[460px] rounded-full bg-amber-100 opacity-80 blur-3xl" />
        <div className="hero-blob hero-blob-3 absolute bottom-[-180px] left-1/3 h-[420px] w-[420px] rounded-full bg-rose-100 opacity-60 blur-3xl" />
        <div className="absolute inset-0">
          <Neighborhood focus={[0.72, 0.5]} />
        </div>
        {/* Melts into the page at the bottom. */}
        <div className="absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-brand-bg to-transparent" />
        {/* Calmer behind the text, so it stays easy to read. */}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-bg/85 via-brand-bg/85 via-65% to-brand-bg/10 lg:bg-gradient-to-r lg:from-brand-bg/95 lg:via-brand-bg/90 lg:via-42% lg:to-brand-bg/10 lg:to-72%" />
      </div>

      <div className="container mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-8 md:pt-20 md:pb-28">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
          {/* ---------- Message and search ---------- */}
          <div className="hero-copy space-y-7 lg:col-span-6">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-brand-lavender-border bg-white/70 px-4 py-1.5 text-sm font-semibold text-brand-primary shadow-xs backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Local services &amp; rooms to rent, in one place
            </p>

            <h1 className="text-display text-brand-text">
              <SplitWords text="Find a trusted" />
              <br />
              <RotatingWord />
              <br />
              <SplitWords text="near you." offset={4} />
            </h1>

            <p className="text-lede max-w-xl text-brand-muted">
              Servo connects you with people nearby. Book a local pro for jobs around the home, or rent a spare room
              from a local host by the month or the night. Prices up front, reviews only from real bookings, and a
              host&apos;s number stays private until they say yes.
            </p>

            {/* Search: one box, two halves of the marketplace. */}
            <form
              onSubmit={handleSearch}
              className="max-w-2xl rounded-2xl border border-zinc-200/90 bg-white/90 p-2 shadow-xl shadow-brand-primary/10 backdrop-blur transition-shadow focus-within:shadow-brand-primary/20"
            >
              <div role="tablist" aria-label="What are you looking for?" className="relative mb-2 grid grid-cols-2 rounded-xl bg-zinc-100/80 p-1">
                <span
                  aria-hidden
                  className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-[var(--ease-out-soft)] ${
                    mode === "rooms" ? "translate-x-full" : ""
                  }`}
                />
                {(
                  [
                    { value: "services", label: "Book a service", icon: Wrench },
                    { value: "rooms", label: "Rent a room", icon: BedDouble },
                  ] as const
                ).map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={mode === value}
                    onClick={() => setMode(value)}
                    className={`relative z-10 inline-flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${
                      mode === value ? "text-brand-primary" : "text-zinc-500 hover:text-zinc-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              <div key={mode} className="hero-fields grid grid-cols-1 gap-2 sm:flex sm:items-center">
                {mode === "services" ? (
                  <label className="flex items-center gap-2.5 border-b border-zinc-100 px-3 py-2 sm:min-w-0 sm:flex-1 sm:border-r sm:border-b-0">
                    <Search className="h-4 w-4 shrink-0 text-brand-primary" />
                    <span className="sr-only">What do you need done?</span>
                    <input
                      value={what}
                      onChange={(e) => setWhat(e.target.value)}
                      placeholder="What needs doing?"
                      className="w-full bg-transparent text-base text-brand-text placeholder:text-zinc-400 focus:outline-none"
                    />
                  </label>
                ) : (
                  <label className="flex items-center gap-2.5 border-b border-zinc-100 px-3 py-2 sm:min-w-0 sm:flex-1 sm:border-r sm:border-b-0">
                    <CalendarCheck className="h-4 w-4 shrink-0 text-brand-primary" />
                    <span className="sr-only">How long are you staying?</span>
                    <select
                      value={stayType}
                      onChange={(e) => setStayType(e.target.value as typeof stayType)}
                      className="w-full bg-transparent text-base text-brand-text focus:outline-none"
                    >
                      <option value="">Any length of stay</option>
                      <option value="MONTHLY">By the month</option>
                      <option value="NIGHTLY">By the night</option>
                    </select>
                  </label>
                )}
                <label className="flex items-center gap-2.5 px-3 py-2 sm:min-w-0 sm:flex-1">
                  <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                  <span className="sr-only">Where?</span>
                  <input
                    value={where}
                    onChange={(e) => setWhere(e.target.value)}
                    placeholder={mode === "services" ? "Your area" : "Area or city"}
                    className="w-full bg-transparent text-base text-brand-text placeholder:text-zinc-400 focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="group btn-shine inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-5 text-base font-semibold text-white shadow-md shadow-brand-primary/30 hover:bg-brand-primary-hover sm:shrink-0 sm:whitespace-nowrap"
                >
                  {mode === "services" ? "Find pros" : "Find rooms"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </form>

            <div key={`pills-${mode}`} className="stagger flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-zinc-500">Popular:</span>
              {PILLS[mode].map((pill) => (
                <Link
                  key={pill.label}
                  href={pill.href}
                  className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 text-sm font-medium text-zinc-700 shadow-2xs hover:-translate-y-0.5 hover:border-brand-primary hover:text-brand-primary"
                >
                  {pill.label}
                </Link>
              ))}
            </div>

            {/* Real numbers from the database; any that are zero are left out. */}
            {(stats.length > 0 || rated) && (
              <dl className="flex flex-wrap gap-x-8 gap-y-3 border-t border-zinc-200/70 pt-6">
                {stats.map((stat) => (
                  <div key={stat.key} className="flex flex-col-reverse">
                    <dt className="text-sm text-brand-muted">{stat.label}</dt>
                    <dd className="font-heading text-3xl font-semibold text-brand-text tabular-nums">
                      <CountUp target={stat.value} />
                    </dd>
                  </div>
                ))}
                {rated && (
                  <div className="flex flex-col-reverse">
                    <dt className="text-sm text-brand-muted">
                      average from {rated.reviewsCount.toLocaleString("en-US")} reviews
                    </dt>
                    <dd className="flex items-center gap-1.5 font-heading text-3xl font-semibold text-brand-text tabular-nums">
                      <CountUp target={rated.averageRating} decimals={1} />
                      <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </div>

          {/* ---------- The two sides of Servo, as a collage ---------- */}
          <div
            aria-hidden
            data-tilt="6"
            className="hero-scene relative mx-auto h-[400px] w-full max-w-lg min-[400px]:h-[460px] sm:h-[560px] lg:col-span-6 lg:max-w-none"
          >
            {/* Services */}
            <div className="hero-card hero-card-1 absolute top-0 left-0 w-[58%] overflow-hidden rounded-3xl border border-white bg-white shadow-2xl shadow-brand-primary/15">
              <div className="relative aspect-[4/5]">
                <Image
                  src={photo("1581578731548-c64695cc6952")}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1024px) 60vw, 360px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-text/70 via-transparent to-transparent" />
                <div className="absolute right-10 bottom-4 left-4 text-white">
                  <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur">
                    <Wrench className="h-3.5 w-3.5" /> Home services
                  </span>
                  <p className="font-heading text-xl font-semibold">Cleaners, plumbers & more</p>
                </div>
              </div>
            </div>

            {/* Rooms */}
            <div className="hero-card hero-card-2 absolute right-0 bottom-0 w-[48%] overflow-hidden rounded-3xl border border-white bg-white shadow-2xl shadow-brand-primary/15">
              <div className="relative aspect-[4/3]">
                <Image src={photo("1522708323590-d24dbb6b0267", 700)} alt="" fill sizes="(max-width: 1024px) 50vw, 320px" className="object-cover" />
              </div>
              <div className="space-y-1 p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lavender px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
                  <BedDouble className="h-3.5 w-3.5" /> Rooms to rent
                </span>
                <p className="font-heading text-lg font-semibold text-brand-text">A spare room, from a local host</p>
                <p className="text-sm text-brand-muted">By the month or by the night</p>
              </div>
            </div>

            {/* How a request goes: a little picture of the app itself. */}
            <div className="hero-card hero-card-3 absolute top-2 right-2 w-52 rounded-2xl min-[400px]:w-60 border border-zinc-200/80 bg-white p-4 shadow-xl sm:right-6">
              <p className="mb-3 text-xs font-bold tracking-wider text-brand-muted uppercase">Your request</p>
              <ol className="space-y-2.5 text-sm">
                {[
                  { icon: Search, text: "Compare prices & reviews" },
                  { icon: CalendarCheck, text: "Ask for a time or dates" },
                  { icon: KeyRound, text: "They accept, you're set" },
                ].map(({ icon: Icon, text }, i) => (
                  <li key={text} className="hero-step flex items-center gap-2.5" style={{ animationDelay: `${900 + i * 350}ms` }}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-medium text-brand-text">{text}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="hero-card hero-card-4 absolute bottom-3 left-4 flex items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-xl sm:left-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <BadgeCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-brand-text">Verified hosts</p>
                <p className="text-xs text-brand-muted">Checked by Servo&apos;s team</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
