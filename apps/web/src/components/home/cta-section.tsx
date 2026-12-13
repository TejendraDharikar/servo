import Link from "next/link";
import { ArrowRight, Wrench, ShieldCheck } from "lucide-react";

export function CtaSection() {
  return (
    <section className="py-20 bg-white">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="relative overflow-hidden rounded-3xl bg-brand-primary px-8 py-14 sm:px-16 sm:py-20 text-white shadow-xl">
          {/* Subtle background decoration */}
          <div className="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute top-0 right-1/4 h-32 w-32 rounded-full bg-white/5 pointer-events-none" />

          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm mb-6 border border-white/15">
              <ShieldCheck className="h-4 w-4" />
              <span>Ready for hassle-free home repairs?</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-4">
              Get your home services completed today.
            </h2>

            <p className="text-base sm:text-lg text-white/80 mb-8 leading-relaxed">
              Join thousands of local homeowners who trust Servo for quick, reliable, and guaranteed work. Find. Book. Done.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <Link
                href="/services"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-sm font-bold text-brand-primary shadow-sm hover:bg-brand-lavender active:scale-95 transition-all"
              >
                <span>Find Services Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/providers"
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
