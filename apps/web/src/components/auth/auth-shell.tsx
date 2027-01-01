import { BadgeCheck, CalendarCheck, Star } from "lucide-react";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { Neighborhood } from "@/components/visual/neighborhood";

/**
 * The sign-in, sign-up and email-link pages: the form on a soft gradient, and on wide screens
 * a dark 3D showcase beside it, with glass cards floating over the neighbourhood at night.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />
      <main className="relative isolate flex-1 overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_15%_10%,var(--color-brand-lavender),transparent),radial-gradient(50%_40%_at_90%_90%,#fdecd6,transparent)] lg:right-1/2"
        />
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:px-8 sm:py-14 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-2 lg:py-8">
          <div className="flex items-center justify-center">{children}</div>
          <AuthShowcase />
        </div>
      </main>
      <Footer />
    </div>
  );
}

function AuthShowcase() {
  return (
    <aside
      aria-hidden
      className="on-dark relative isolate hidden overflow-hidden rounded-[2rem] bg-[#1E1240] p-12 text-white shadow-2xl shadow-brand-primary/30 lg:flex lg:flex-col lg:justify-between"
    >
      <div className="absolute inset-0 -z-10">
        <Neighborhood time="night" focus={[0.5, 0.7]} />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-[#1E1240] via-[#1E1240]/85 via-40% to-[#1E1240]/25 to-70%" />

      <div className="hero-copy max-w-md space-y-4">
        <span className="eyebrow text-white/80">Servo</span>
        <p className="font-heading text-4xl leading-tight font-semibold tracking-tight text-balance">
          Trusted local pros and rooms,{" "}
          <span className="bg-gradient-to-r from-amber-200 via-rose-200 to-fuchsia-200 bg-clip-text text-transparent">
            a few taps away.
          </span>
        </p>
        <p className="text-white/70">Prices up front, reviews only from real bookings, and your number stays private.</p>
      </div>

      {/* Glass cards at different depths, leaning towards the mouse. */}
      <div data-tilt="10" className="tile-scene relative mx-auto h-72 w-full max-w-md">
        <div className="glass-card top-0 left-0 w-64 [--r:-4deg] [--z:20px]">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Booking accepted</p>
              <p className="text-xs text-white/60">Deep clean · Sat, 10:00 AM</p>
            </div>
          </div>
        </div>
        <div className="glass-card top-24 right-0 w-64 [--r:3deg] [--z:90px] [animation-delay:-3s]">
          <div className="mb-2 flex gap-0.5 text-amber-300">
            {Array.from({ length: 5 }, (_, i) => (
              <Star key={i} className="h-4 w-4 fill-current" />
            ))}
          </div>
          <p className="font-heading text-base leading-snug">Reviews only from customers whose job is done.</p>
        </div>
        <div className="glass-card bottom-0 left-10 [--r:-2deg] [--z:140px] [animation-delay:-5s]">
          <div className="flex items-center gap-2.5">
            <BadgeCheck className="h-5 w-5 text-sky-200" />
            <p className="text-sm font-semibold">Verified host</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
