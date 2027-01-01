import Link from "next/link";
import { Neighborhood } from "@/components/visual/neighborhood";
import { SplitWords } from "@/components/visual/split-words";
import { ArrowRight, ShieldCheck, Wrench } from "lucide-react";

export function CtaSection() {
  return (
    <section className="py-20 bg-white">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-primary via-[#5a3a9e] to-[#2e1d5c] px-6 py-14 text-white shadow-2xl shadow-brand-primary/30 sm:px-14 sm:py-20 lg:px-20">
          {/* The neighbourhood at night: pros on their way, and a light for every job done. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <Neighborhood time="night" focus={[0.75, 0.5]} />
            {/* Darker behind the text, so it stays easy to read. */}
            <div className="absolute inset-0 bg-[#1E1240]/82 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#1E1240] lg:via-[#1E1240]/90 lg:via-50% lg:to-transparent lg:to-78%" />
          </div>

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
        </div>
      </div>
    </section>
  );
}
