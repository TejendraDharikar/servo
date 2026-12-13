import Link from "next/link";
import { Wrench, ShieldCheck, CheckCircle2 } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full border-t border-zinc-200/80 bg-white pt-16 pb-12">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Brand & Value Row */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-zinc-100">
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm">
                <Wrench className="h-5 w-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold tracking-tight text-brand-text">
                  Servo
                </span>
                <span className="text-[12px] font-medium tracking-wide text-brand-primary -mt-1">
                  Find. Book. Done.
                </span>
              </div>
            </Link>

            <p className="text-sm text-brand-muted max-w-sm leading-relaxed">
              The modern marketplace connecting homeowners with verified, high-rating local service professionals. Quality workmanship, upfront rates, zero hassle.
            </p>

            <div className="flex items-center gap-4 text-xs font-medium text-brand-text pt-2">
              <span className="inline-flex items-center gap-1.5 text-zinc-700">
                <ShieldCheck className="h-4 w-4 text-brand-primary" />
                100% Verified Pros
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
                <Link href="/terms" className="hover:text-brand-primary transition-colors">
                  Quality Standards
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-brand-primary transition-colors">
                  Insurance Requirements
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-brand-text mb-4">Trust & Support</h4>
            <ul className="space-y-2.5 text-sm text-brand-muted">
              <li>
                <span className="block text-zinc-500 text-xs">Customer Support:</span>
                <span className="font-medium text-brand-text">support@servo.local</span>
              </li>
              <li>
                <span className="block text-zinc-500 text-xs mt-2">Hours:</span>
                <span className="font-medium text-brand-text">Mon - Sat: 7am - 8pm</span>
              </li>
              <li>
                <Link href="/rooms/guide" className="hover:text-brand-primary transition-colors">
                  Renting a room: deposits and agreements
                </Link>
              </li>
              <li className="pt-2">
                <div className="rounded-lg bg-brand-lavender/50 p-3 border border-brand-lavender-border text-xs text-brand-text">
                  <div className="font-semibold text-brand-primary mb-0.5">Servo Guarantee</div>
                  If you aren&apos;t satisfied with your service, we&apos;ll work to make it right.
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright row */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-brand-muted">
          <p>&copy; {new Date().getFullYear()} Servo Inc. Find. Book. Done. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-brand-text transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-brand-text transition-colors">
              Terms of Service
            </Link>
            <Link href="/security" className="hover:text-brand-text transition-colors">
              Security
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
