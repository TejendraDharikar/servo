"use client";

import { Logo } from "@/components/brand/logo";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import AuthNav from "./auth-nav";
import { NotificationBell } from "./notification-bell";
import { EmailConfirmBar } from "./email-confirm-bar";

export default function Navbar() {
  const pathname = usePathname();
  // Open only on the page it was opened on: going to another page (the back button too) closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenOn === pathname;
  const setMobileMenuOpen = (open: boolean) => setMenuOpenOn(open ? pathname : null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  const navLinks = [
    { name: "Services", href: "/services" },
    { name: "Providers", href: "/providers" },
    { name: "Rooms", href: "/rooms" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <>
      <header className="header-lift sticky top-0 z-50 w-full border-b border-zinc-200/80 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/80">
        {/* Fills as the page scrolls. */}
        <span
          aria-hidden
          className="scroll-progress pointer-events-none absolute inset-x-0 -bottom-px h-[2px] bg-gradient-to-r from-brand-primary via-fuchsia-500 to-amber-400"
        />
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-8 max-w-7xl">
          {/* Brand Logo & Tagline */}
          <div className="flex items-center gap-6">
            <Link href="/" aria-label="Servo home" className="group">
              <Logo taglineClassName="hidden sm:block" />
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden xl:flex items-center gap-1 pl-4" aria-label="Main Navigation">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={`link-underline mx-2.5 py-1 text-[0.97rem] font-medium ${
                    isActive(link.href) ? "text-brand-primary" : "text-zinc-600 hover:text-brand-text"
                  }`}
                >
                  {link.name}
                </Link>
              ))}
            </nav>
          </div>

          {/* Right CTA / Auth Buttons. From xl: signed in, they don't fit beside the links before. */}
          <div className="hidden xl:flex items-center gap-3">
            <AuthNav variant="desktop" />
          </div>

          {/* Mobile Hamburger Toggle */}
          <div className="flex xl:hidden items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex items-center justify-center rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 focus:outline-none focus:ring-2 focus:ring-brand-primary"
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-b border-zinc-200 bg-white px-4 pt-2 pb-6 space-y-3 shadow-lg animate-in slide-in-from-top-2">
            <nav className="flex flex-col space-y-1">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-base font-medium ${
                  pathname === "/"
                    ? "bg-brand-lavender text-brand-primary font-semibold"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                Home
              </Link>
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-2 text-base font-medium ${
                    isActive(link.href)
                      ? "bg-brand-lavender text-brand-primary font-semibold"
                      : "text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  {link.name}
                </Link>
              ))}
            </nav>

            <div className="border-t border-zinc-100 pt-3 flex flex-col gap-2">
              <AuthNav variant="mobile" onNavigate={() => setMobileMenuOpen(false)} />
            </div>
          </div>
        )}
        <EmailConfirmBar />
      </header>
      {/* Tapping the page under an open menu closes it. */}
      {mobileMenuOpen && (
        <div aria-hidden="true" className="fixed inset-0 z-40 bg-zinc-950/20 xl:hidden" onClick={() => setMobileMenuOpen(false)} />
      )}
    </>
  );
}
