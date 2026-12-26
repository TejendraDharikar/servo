import Link from "next/link";
import { Aurora } from "@/components/visual/aurora";
import { Orb } from "@/components/visual/orb";
import { SplitWords } from "@/components/visual/split-words";
import { ArrowRight, BedDouble, ShieldCheck, Sparkles, Star, Wrench } from "lucide-react";

export function CtaSection() {
  return (
    <section className="py-20 bg-white">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="relative grid items-center gap-12 overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-primary via-[#5a3a9e] to-[#2e1d5c] px-6 py-14 text-white shadow-2xl shadow-brand-primary/30 sm:px-14 sm:py-20 lg:grid-cols-[1fr_auto] lg:px-20">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70">
            <Aurora variant="dark" />
          </div>
          {/* A perspective grid fading into the distance, and a soft glow. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 [background-image:linear-gradient(rgb(255_255_255/0.08)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.08)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:linear-gradient(to_top,black,transparent)] [transform:perspective(500px)_rotateX(60deg)] origin-bottom"
          />
          <div aria-hidden className="pointer-events-none absolute -top-20 -right-10 h-80 w-80 rounded-full bg-fuchsia-400/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl" />

          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm mb-6 border border-white/15">
              <ShieldCheck className="h-4 w-4" />
              <span>Ready for hassle-free home repairs?</span>
            </div>

            <h2 className="on-dark text-title mb-4 text-white">
              <SplitWords text="Find the right person" />{" "}
              <SplitWords text="for the job." accent offset={4} />
            </h2>

            <p className="text-lede text-white/80 mb-8">
              Compare local pros, see their real reviews and upfront prices, and book in a few minutes. Find. Book. Done.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <Link
                href="/services"
                className="btn-shine inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-sm font-bold text-brand-primary shadow-sm hover:bg-brand-lavender active:scale-95 transition-all"
              >
                <span>Find Services Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/register"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-transparent px-7 text-sm font-semibold text-white hover:bg-white/10 active:scale-95 transition-all"
              >
                <Wrench className="h-4 w-4" />
                <span>Join as a Service Provider</span>
              </Link>
            </div>
          </div>

          {/* A glossy 3D orb that turns towards the mouse, with rings and glass chips around it. */}
          <div aria-hidden className="relative z-10 mx-auto hidden h-72 w-72 items-center justify-center sm:flex">
            <span className="cube-orbit" />
            <span className="cube-orbit cube-orbit-2" />
            <Orb className="h-full w-full" />
            <span className="orb-chip top-4 -left-2 [animation-delay:-1s]">
              <Wrench className="h-5 w-5" />
            </span>
            <span className="orb-chip right-0 bottom-10 [animation-delay:-3s]">
              <BedDouble className="h-5 w-5" />
            </span>
            <span className="orb-chip bottom-0 left-8 [animation-delay:-5s]">
              <Star className="h-5 w-5 fill-amber-200 text-amber-200" />
            </span>
            <Sparkles className="float-slow absolute -top-2 right-6 h-6 w-6 text-amber-200" />
          </div>
        </div>
      </div>
    </section>
  );
}
