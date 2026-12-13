"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Search, MapPin, ArrowRight, ShieldCheck, Star } from "lucide-react";

export function HeroSection() {
  const router = useRouter();
  const [serviceQuery, setServiceQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (serviceQuery.trim()) params.set("query", serviceQuery.trim());
    if (locationQuery.trim()) params.set("location", locationQuery.trim());
    router.push(`/services?${params.toString()}`);
  };

  const quickPills = [
    { label: "Deep Cleaning", href: "/services?category=cleaning" },
    { label: "Emergency Plumber", href: "/services?category=plumbing" },
    { label: "Electrician", href: "/services?category=electrical" },
    { label: "Wall Painting", href: "/services?category=painting" },
  ];

  return (
    <section className="relative overflow-hidden bg-brand-bg pt-10 pb-16 md:pt-16 md:pb-24 border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Text & Search Area */}
          <div className="lg:col-span-7 space-y-6 text-left">
            {/* Trust Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-lavender-border bg-brand-lavender px-3.5 py-1 text-xs font-semibold text-brand-primary shadow-xs">
              <ShieldCheck className="h-4 w-4" />
              <span>Verified Professionals & Guaranteed Workmanship</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-brand-text leading-[1.12]">
              Your everyday services, <br className="hidden sm:inline" />
              <span className="text-brand-primary">made simple.</span>
            </h1>

            {/* Supporting Copy */}
            <p className="text-base sm:text-lg text-brand-muted max-w-xl leading-relaxed">
              Find verified local specialists, compare transparent upfront pricing, and book trusted home services with speed and confidence.
            </p>

            {/* Practical Search Box */}
            <form
              onSubmit={handleSearch}
              className="rounded-2xl border border-zinc-200/90 bg-white p-2.5 shadow-lg shadow-zinc-200/50 max-w-2xl transition-all focus-within:border-brand-primary/60 focus-within:ring-2 focus-within:ring-brand-primary/20"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                {/* Service Query Input */}
                <div className="sm:col-span-6 flex items-center gap-2.5 px-3 py-2 border-b sm:border-b-0 sm:border-r border-zinc-100">
                  <Search className="h-4 w-4 text-brand-primary shrink-0" />
                  <label htmlFor="hero-service-query" className="sr-only">
                    What service do you need?
                  </label>
                  <input
                    id="hero-service-query"
                    type="text"
                    value={serviceQuery}
                    onChange={(e) => setServiceQuery(e.target.value)}
                    placeholder="What service do you need? (e.g. Plumbing)"
                    className="w-full bg-transparent text-sm text-brand-text placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>

                {/* Location Input */}
                <div className="sm:col-span-4 flex items-center gap-2.5 px-3 py-2">
                  <MapPin className="h-4 w-4 text-zinc-400 shrink-0" />
                  <label htmlFor="hero-location-query" className="sr-only">
                    Location or ZIP code
                  </label>
                  <input
                    id="hero-location-query"
                    type="text"
                    value={locationQuery}
                    onChange={(e) => setLocationQuery(e.target.value)}
                    placeholder="Location / Neighborhood"
                    className="w-full bg-transparent text-sm text-brand-text placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>

                {/* Submit Action */}
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-brand-primary-hover active:scale-95"
                  >
                    <span>Search</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            {/* Quick Keyword Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-brand-muted">
              <span className="font-medium text-zinc-500">Popular:</span>
              {quickPills.map((pill) => (
                <Link
                  key={pill.label}
                  href={pill.href}
                  className="rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-700 border border-zinc-200 hover:border-brand-primary hover:text-brand-primary transition-colors shadow-2xs"
                >
                  {pill.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Image Visual / Trust Card */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              {/* Primary Visual Photo */}
              <div className="relative aspect-[4/3] sm:aspect-[5/4] w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100 shadow-xl">
                <Image
                  src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1000&q=80"
                  alt="Verified specialist providing quality home service"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 500px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-text/50 via-transparent to-transparent" />

                {/* Bottom right, clear of the rating badge that overlaps the bottom left. */}
                <div className="absolute bottom-4 right-4 max-w-[60%] text-right text-white">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-brand-lavender block">
                    Certified Professional
                  </span>
                  <p className="text-sm font-semibold">
                    Clara Vance &bull; Deep Cleaning Specialist
                  </p>
                </div>
              </div>

              {/* Floating Social Proof Badge */}
              <div className="float-slow absolute -bottom-6 -left-4 sm:-left-6 rounded-xl border border-zinc-200/80 bg-white p-3.5 shadow-lg flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-brand-text flex items-center gap-1">
                    4.9 / 5.0
                    <span className="text-xs font-normal text-brand-muted">(1,800+ reviews)</span>
                  </div>
                  <p className="text-xs text-brand-muted">Top rated by local homeowners</p>
                </div>
              </div>

              {/* Floating Speed Badge */}
              <div className="float-slow [animation-delay:-3s] absolute -top-4 -right-4 hidden sm:flex items-center gap-2 rounded-xl border border-brand-lavender-border bg-brand-lavender px-3 py-2 text-xs font-semibold text-brand-primary shadow-md">
                <ShieldCheck className="h-4 w-4" />
                <span>Servo Protection Plan</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
