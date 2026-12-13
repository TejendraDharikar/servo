import { ShieldCheck, CircleDollarSign, Star, Lock } from "lucide-react";

export function TrustSafetySection() {
  const pillars = [
    {
      icon: ShieldCheck,
      title: "Verified Professionals",
      description: "Every specialist undergoes mandatory background checks, license validation, and identity screening before accepting jobs.",
    },
    {
      icon: CircleDollarSign,
      title: "Transparent, Upfront Rates",
      description: "Know your cost before booking. Zero hidden arrival fees, surprise upcharges, or arbitrary estimates.",
    },
    {
      icon: Star,
      title: "Authentic Customer Reviews",
      description: "All ratings come from confirmed, completed bookings. Real feedback from real homeowners in your community.",
    },
    {
      icon: Lock,
      title: "The Servo Guarantee",
      description: "If a job isn't done right to standard specifications, our support team steps in immediately to ensure it's resolved.",
    },
  ];

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="rounded-3xl border border-brand-lavender-border bg-gradient-to-br from-brand-lavender/30 via-white to-brand-bg p-8 sm:p-12 lg:p-16">
          <div className="max-w-2xl mb-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lavender px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-primary mb-3">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trust & Safety First
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-text tracking-tight mb-3">
              Built on Accountability and Peace of Mind
            </h2>
            <p className="text-base text-brand-muted leading-relaxed">
              We know letting a service professional into your home requires complete trust. Here is how Servo ensures high standards for every service call.
            </p>
          </div>

          <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="space-y-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-lg text-brand-text">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
