import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";
import { BookScene, DiscoverScene, DoneScene } from "./step-scenes";

export function HowItWorksSection() {
  const steps = [
    {
      step: "01",
      title: "Discover",
      description: "Search by service or trade. Compare prices, ratings and what past customers said.",
      scene: DiscoverScene,
    },
    {
      step: "02",
      title: "Book",
      description: "Pick a date and time and send the request. The pro accepts it, and the price you saw stays on the booking.",
      scene: BookScene,
    },
    {
      step: "03",
      title: "Get it done",
      description: "The pro does the job and marks it done. Your review then helps the next person choose.",
      scene: DoneScene,
    },
  ];

  return (
    <section className="relative overflow-hidden py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="reveal">
          <SectionHeading
            align="center"
            eyebrow="Simple & transparent"
            title="How"
            accent="Servo works"
            description="From search to a finished job in three steps. Find. Book. Done."
          />
        </div>

        <div className="relative">
          {/* The path from one step to the next, behind the cards. */}
          <div aria-hidden className="pointer-events-none absolute top-40 right-[16%] left-[16%] hidden border-t-2 border-dashed border-brand-lavender-border md:block" />
          <Scene as="ol" enter="land" className="iso-columns relative grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            {steps.map((item) => (
              <li
                key={item.step}
                data-tilt="8"
                className="group tilt-glare lift relative flex flex-col items-center rounded-3xl border border-zinc-200/80 bg-white px-6 pt-10 pb-8 text-center shadow-xs"
              >
                {/* A big number in the corner, in outline. */}
                <span
                  aria-hidden
                  className="absolute top-3 right-5 font-heading text-6xl font-semibold text-transparent [-webkit-text-stroke:1.5px_var(--color-brand-lavender-border)]"
                >
                  {item.step}
                </span>

                <item.scene />

                <h3 className="mb-3 font-heading text-2xl font-semibold text-brand-text">
                  <span className="sr-only">Step {Number(item.step)}: </span>
                  {item.title}
                </h3>

                <p className="max-w-xs text-base leading-relaxed text-brand-muted">{item.description}</p>
              </li>
            ))}
          </Scene>
        </div>
      </div>
    </section>
  );
}
