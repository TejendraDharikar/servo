import { Neighborhood } from "./neighborhood";

interface AppBannerProps {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Shown on the right on wide screens, under the text on phones. */
  aside?: React.ReactNode;
  /** A 3D scene between the text and the aside, on wide screens: a `Diorama`. */
  scene?: React.ReactNode;
}

/**
 * The header of a signed-in page (dashboard, bookings, stays…): white text over the
 * neighbourhood at night, which fades away behind the words.
 */
export function AppBanner({ eyebrow, title, description, aside, scene }: AppBannerProps) {
  return (
    <section className="on-dark relative isolate mb-8 overflow-hidden rounded-[2rem] bg-[#1E1240] text-white shadow-2xl shadow-brand-primary/25">
      <div aria-hidden className="absolute inset-0 -z-10">
        <Neighborhood time="night" focus={[0.75, 0.5]} />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[#1E1240]/80 md:bg-transparent md:bg-gradient-to-r md:from-[#1E1240] md:via-[#1E1240]/85 md:via-45% md:to-[#1E1240]/15 md:to-75%" />

      <div className="flex flex-col gap-6 px-6 py-8 sm:px-10 sm:py-10 md:flex-row md:items-center md:justify-between">
        <div className="hero-copy max-w-2xl space-y-3">
          <span className="eyebrow text-white/75">{eyebrow}</span>
          <h1 className="text-page-title text-white">{title}</h1>
          {description && <div className="text-base text-white/75 sm:text-lg">{description}</div>}
        </div>
        {scene && <div className="-my-4 ml-auto hidden shrink-0 lg:block">{scene}</div>}
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </section>
  );
}
