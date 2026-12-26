import { Logo } from "@/components/brand/logo";
import Link from "next/link";
import { ShieldCheck, CheckCircle2 } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full overflow-hidden border-t border-zinc-200/80 bg-white pt-10 sm:pt-16">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Brand & Value Row */}
        {/* Phones: links in two columns, so the footer stays short. Tablets: three, under the brand. */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-8 md:gap-10 pb-8 md:pb-12 border-b border-zinc-100">
          <div className="col-span-2 sm:col-span-3 lg:col-span-2 space-y-4">
            <Link href="/" aria-label="Servo home" className="group inline-flex">
              <Logo markClassName="h-9 w-9" taglineClassName="text-brand-primary" />
            </Link>

            <p className="text-sm text-brand-muted max-w-sm leading-relaxed">
              A local marketplace: book people nearby for jobs around the home, or rent a spare room from a local host.
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-brand-text pt-2">
              <span className="inline-flex items-center gap-1.5 text-zinc-700">
                <ShieldCheck className="h-4 w-4 text-brand-primary" />
                Real Reviews Only
              </span>
              <span className="inline-flex items-center gap-1.5 text-zinc-700">
                <CheckCircle2 className="h-4 w-4 text-brand-primary" />
                Upfront Pricing
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-brand-text mb-4">Discover Services</h4>
            <ul className="space-y-2.5 text-sm text-brand-muted">
              <li>
                <Link href="/services?category=cleaning" className="hover:text-brand-primary transition-colors">
                  House Cleaning
                </Link>
              </li>
              <li>
                <Link href="/services?category=plumbing" className="hover:text-brand-primary transition-colors">
                  Plumbing & Leak Repairs
                </Link>
              </li>
              <li>
                <Link href="/services?category=electrical" className="hover:text-brand-primary transition-colors">
                  Electrical & Lighting
                </Link>
              </li>
              <li>
                <Link href="/services?category=painting" className="hover:text-brand-primary transition-colors">
                  Interior Painting
                </Link>
              </li>
              <li>
                <Link href="/services?category=appliance-repair" className="hover:text-brand-primary transition-colors">
                  Appliance Diagnostics
                </Link>
              </li>
              <li>
                <Link href="/services?category=moving" className="hover:text-brand-primary transition-colors">
                  Local Moving Assistance
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-brand-text mb-4">For Providers</h4>
            <ul className="space-y-2.5 text-sm text-brand-muted">
              <li>
                <Link href="/providers" className="hover:text-brand-primary transition-colors">
                  Explore Provider Directory
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-brand-primary transition-colors">
                  Apply as a Specialist
                </Link>
              </li>
              <li>
                <Link href="/hosting" className="hover:text-brand-primary transition-colors">
                  List a room
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <h4 className="text-sm font-semibold text-brand-text mb-4">Trust &amp; safety</h4>
            <ul className="space-y-2.5 text-sm text-brand-muted">
              <li>
                <Link href="/rooms/guide" className="hover:text-brand-primary transition-colors">
                  Renting a room: deposits and agreements
                </Link>
              </li>
              <li className="pt-2">
                <div className="rounded-lg bg-brand-lavender/50 p-3 border border-brand-lavender-border text-xs text-brand-text">
                  <div className="font-semibold text-brand-primary mb-0.5">Something wrong with a room?</div>
                  Report it from the room page and Servo&apos;s team will review it.
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright row */}
        <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-brand-muted">
          <p>&copy; {new Date().getFullYear()} Servo. Find. Book. Done.</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-brand-text transition-colors">
              Privacy policy
            </Link>
            <Link href="/terms" className="hover:text-brand-text transition-colors">
              Terms of service
            </Link>
          </div>
        </div>

        {/* The name, huge and fading out, leaning towards the mouse. */}
        <p
          aria-hidden
          data-tilt="5"
          className="footer-wordmark mt-6 -mb-[0.2em] text-center font-heading leading-none font-extrabold tracking-[-0.06em] select-none sm:mt-12"
        >
          Servo
        </p>
      </div>
    </footer>
  );
}
