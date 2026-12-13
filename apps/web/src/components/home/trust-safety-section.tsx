import { ShieldCheck, CircleDollarSign, Star, Flag } from "lucide-react";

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
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="rounded-3xl border border-brand-lavender-border bg-gradient-to-br from-brand-lavender/30 via-white to-brand-bg p-8 sm:p-12 lg:p-16">
          <div className="max-w-2xl mb-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lavender px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-primary mb-3">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trust & safety
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-text tracking-tight mb-3">
              What keeps it honest
            </h2>
            <p className="text-base text-brand-muted leading-relaxed">
              Letting someone into your home, or moving into theirs, takes trust. Here is what Servo actually does about it.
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
