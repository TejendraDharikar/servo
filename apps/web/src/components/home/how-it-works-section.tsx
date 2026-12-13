import { Search, CalendarCheck, CheckCircle2 } from "lucide-react";

export function HowItWorksSection() {
  const steps = [
    {
      step: "01",
      title: "Discover",
      description: "Search by service or trade. Review transparent upfront pricing, customer ratings, and verified credentials.",
      icon: Search,
    },
    {
      step: "02",
      title: "Book",
      description: "Select your preferred appointment window. Receive instant confirmation without endless phone calls or estimates.",
      icon: CalendarCheck,
    },
    {
      step: "03",
      title: "Get It Done",
      description: "Your specialist arrives equipped and completes the job. Enjoy peace of mind backed by the Servo Quality Guarantee.",
      icon: CheckCircle2,
    },
  ];

  return (
    <section className="py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-primary block mb-2">
            Simple & Transparent
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-text tracking-tight mb-3">
            How Servo Works
          </h2>
          <p className="text-sm sm:text-base text-brand-muted">
            From search to completion in three frictionless steps. Find. Book. Done.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="stagger grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col items-center text-center rounded-2xl border border-zinc-200/80 bg-white p-8 shadow-xs hover:shadow-md transition-shadow"
              >
                {/* Step badge */}
                <div className="absolute top-4 right-4 text-xs font-bold tracking-widest text-brand-primary/40">
                  {item.step}
                </div>

                {/* Icon */}
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-lavender text-brand-primary mb-6 shadow-inner">
                  <Icon className="h-8 w-8" />
                </div>

                <h3 className="text-xl font-bold text-brand-text mb-3">
                  {item.title}
                </h3>

                <p className="text-sm text-brand-muted leading-relaxed max-w-xs">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
