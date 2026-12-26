import { Search, CalendarCheck, CheckCircle2 } from "lucide-react";
import { SectionHeading } from "./section-heading";

export function HowItWorksSection() {
  const steps = [
    {
      step: "01",
      title: "Discover",
      description: "Search by service or trade. Compare prices, ratings and what past customers said.",
      icon: Search,
    },
    {
      step: "02",
      title: "Book",
      description: "Pick a date and time and send the request. The pro accepts it, and the price you saw stays on the booking.",
      icon: CalendarCheck,
    },
    {
      step: "03",
      title: "Get it done",
      description: "The pro does the job and marks it done. Your review then helps the next person choose.",
      icon: CheckCircle2,
    },
  ];

  return (
    <section className="relative overflow-hidden py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <SectionHeading
          align="center"
          eyebrow="Simple & transparent"
          title={<>How <span className="text-gradient">Servo works</span></>}
          description="From search to a finished job in three steps. Find. Book. Done."
        />

        <div className="relative">
          {/* The path from one step to the next, behind the cards. */}
          <div aria-hidden className="pointer-events-none absolute top-16 right-[16%] left-[16%] hidden border-t-2 border-dashed border-brand-lavender-border md:block" />
          <ol className="stagger relative grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.step}
                  data-tilt="8"
                  className="tilt-glare lift relative flex flex-col items-center rounded-3xl border border-zinc-200/80 bg-white/90 p-8 text-center shadow-xs backdrop-blur"
                >
                  {/* A big number in the corner, in outline. */}
                  <span
                    aria-hidden
                    className="absolute top-3 right-5 font-heading text-6xl font-semibold text-transparent [-webkit-text-stroke:1.5px_var(--color-brand-lavender-border)]"
                  >
                    {item.step}
                  </span>
  
                  {/* An icon on a stack of tiles, for a little depth. */}
                  <div className="relative mb-7 h-16 w-16">
                    <span aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-2xl bg-amber-200/70" />
                    <span aria-hidden className="absolute inset-0 translate-x-1 translate-y-1 rounded-2xl bg-brand-lavender-border" />
                    <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-[#8b5cf6] text-white shadow-lg shadow-brand-primary/30">
                      <Icon className="h-8 w-8" />
                    </span>
                  </div>
  
                  <h3 className="mb-3 font-heading text-2xl font-semibold text-brand-text">
                    <span className="sr-only">Step {Number(item.step)}: </span>
                    {item.title}
                  </h3>
  
                  <p className="max-w-xs text-base leading-relaxed text-brand-muted">{item.description}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
