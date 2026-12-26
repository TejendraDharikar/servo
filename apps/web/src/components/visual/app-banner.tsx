import { Aurora } from "./aurora";

interface AppBannerProps {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Shown on the right on wide screens, under the text on phones. */
  aside?: React.ReactNode;
}

/**
 * The header of a signed-in page (dashboard, bookings): white text over deep-purple silk, with
 * a soft glow and a fine grid for depth.
 */
export function AppBanner({ eyebrow, title, description, aside }: AppBannerProps) {
  return (
    <section className="on-dark relative isolate mb-8 overflow-hidden rounded-[2rem] bg-[#1E1240] text-white shadow-2xl shadow-brand-primary/25">
      <div aria-hidden className="absolute inset-0 -z-10 opacity-80">
        <Aurora variant="dark" />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#1E1240]/85 via-[#1E1240]/45 to-transparent" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 [background-image:linear-gradient(rgb(255_255_255/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.06)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:linear-gradient(to_left,black,transparent_70%)]"
      />

      <div className="flex flex-col gap-6 px-6 py-8 sm:px-10 sm:py-10 md:flex-row md:items-center md:justify-between">
        <div className="hero-copy max-w-2xl space-y-3">
          <span className="eyebrow text-white/75">{eyebrow}</span>
          <h1 className="text-page-title text-white">{title}</h1>
          {description && <div className="text-base text-white/75 sm:text-lg">{description}</div>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </section>
  );
}
