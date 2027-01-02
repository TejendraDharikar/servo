import { ShieldCheck, CircleDollarSign, Star, Flag } from "lucide-react";
import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";
import { TrustEmblem } from "./trust-emblem";

export function TrustSafetySection() {
  const pillars = [
    {
      icon: ShieldCheck,
      title: "Verified hosts",
      description: "Servo's team checks who a host is before they get the verified badge. Look for it on the room page before you ask for a stay.",
    },
    {
      icon: CircleDollarSign,
      title: "Prices before you book",
      description: "Every service shows its price up front, and your booking keeps that price even if the pro changes it later.",
    },
    {
      icon: Star,
      title: "Reviews from real bookings",
      description: "Only the customer who booked a job can review it, and only once it's done. Stays are reviewed after they end.",
    },
    {
      icon: Flag,
      title: "Rooms you can report",
      description: "Spot a scam, a misleading listing or an unsafe room? Report it and Servo's team reviews it, and can take the room down. Phone numbers stay private until a host accepts.",
    },
  ];

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="relative overflow-hidden rounded-[2rem] border border-brand-lavender-border bg-gradient-to-br from-brand-lavender/40 via-white to-brand-bg p-6 sm:p-12 lg:p-16">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-lavender opacity-70 blur-3xl" />
          <div className="relative flex flex-col items-center gap-x-8 lg:flex-row lg:justify-between">
            <div className="reveal">
              <SectionHeading
                eyebrow="Trust & safety"
                title="What keeps it"
                accent="honest"
                description="Letting someone into your home, or moving into theirs, takes trust. Here is what Servo actually does about it."
              />
            </div>
            <Scene enter="land" className="order-first shrink-0 lg:order-none">
              <div>
                <TrustEmblem />
              </div>
            </Scene>
          </div>

          <Scene enter="stand" className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  data-tilt="7"
                  className="group lift tilt-glare space-y-3 rounded-2xl border border-white bg-white/75 p-6 shadow-xs backdrop-blur"
                >
                  <div className="icon-flip flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-primary to-[#8b5cf6] text-white shadow-md shadow-brand-primary/25">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-heading text-xl font-semibold text-brand-text">{pillar.title}</h3>
                  <p className="text-sm text-brand-muted leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </Scene>
        </div>
      </div>
    </section>
  );
}
