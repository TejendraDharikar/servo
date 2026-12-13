import { cn } from "@/lib/utils";

/**
 * The Servo mark: an "S" under a roof, for help around the home and rooms to rent,
 * with an amber dot for the local spot where it all gets done.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("h-10 w-10 shrink-0", className)}>
      <rect width="48" height="48" rx="13" className="fill-brand-primary" />
      <path
        className="logo-roof"
        d="M10.5 21.5 L24 10.5 L37.5 21.5"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M30.5 24.8 C29.4 22.9 27.2 22 24.2 22 C20.2 22 17.6 23.8 17.6 26.6 C17.6 32.2 30.6 29.6 30.6 35.2 C30.6 38 27.8 39.5 24 39.5 C20.6 39.5 18.2 38.4 17 36.2"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle className="logo-dot" cx="37.5" cy="11" r="3.2" fill="#FBBF24" />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  tagline = true,
  taglineClassName,
}: {
  className?: string;
  markClassName?: string;
  tagline?: boolean;
  taglineClassName?: string;
}) {
  return (
    <span className={cn("logo flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span className="flex flex-col">
        <span className="font-heading text-[1.4rem] leading-none font-semibold tracking-tight text-brand-text">Servo</span>
        {tagline && (
          <span className={cn("mt-1 text-[12px] font-medium tracking-wide text-brand-muted", taglineClassName)}>
            Find. Book. Done.
          </span>
        )}
      </span>
    </span>
  );
}
