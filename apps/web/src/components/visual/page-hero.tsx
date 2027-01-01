import type { LucideIcon } from "lucide-react";
import { Neighborhood } from "./neighborhood";
import { HeadingWords } from "@/components/home/section-heading";

interface PageHeroProps {
  eyebrow: string;
  title: string;
  /** The highlighted words after the title. */
  accent?: string;
  description: React.ReactNode;
  /** Three icons for the floating 3D tiles: the big one first. */
  icons: [LucideIcon, LucideIcon, LucideIcon];
  /** Buttons or links under the description. */
  children?: React.ReactNode;
}

/**
 * The banner at the top of a search page: the neighbourhood by day behind the title, and three
 * glass tiles floating at different depths that lean towards the mouse.
 */
export function PageHero({ eyebrow, title, accent, description, icons, children }: PageHeroProps) {
  const [Big, Left, Right] = icons;
  return (
    <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] border border-white bg-gradient-to-br from-brand-lavender via-brand-bg to-amber-50 shadow-xl shadow-brand-primary/10 md:mb-10">
      <div className="absolute inset-0 -z-10">
        <Neighborhood focus={[0.8, 0.5]} />
      </div>
      {/* Keeps the text easy to read over the houses. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-white/85 md:bg-transparent md:bg-gradient-to-r md:from-white/95 md:via-white/90 md:via-45% md:to-white/5 md:to-80%" />

      <div className="grid items-center gap-8 px-6 py-10 sm:px-10 sm:py-14 md:grid-cols-[1fr_auto] lg:px-14">
        <div className="hero-copy max-w-2xl space-y-4">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="text-page-title text-brand-text">
            <HeadingWords title={title} accent={accent} />
          </h1>
          <p className="text-lede text-brand-muted">{description}</p>
          {children}
        </div>

        <div aria-hidden data-tilt="12" className="tile-scene relative mr-4 hidden h-52 w-60 md:block">
          <span className="glass-tile top-12 left-16 h-28 w-28 [--z:60px]">
            <Big className="h-12 w-12" strokeWidth={1.6} />
          </span>
          <span className="glass-tile top-1 left-0 h-16 w-16 [--r:-10deg] [--z:20px] [animation-delay:-2s]">
            <Left className="h-7 w-7" strokeWidth={1.8} />
          </span>
          <span className="glass-tile right-0 bottom-2 h-[4.5rem] w-[4.5rem] [--r:8deg] [--z:110px] [animation-delay:-4s]">
            <Right className="h-8 w-8" strokeWidth={1.8} />
          </span>
          <span className="glass-tile glass-tile-dot top-4 right-6 h-6 w-6 [--z:140px] [animation-delay:-1s]" />
          <span className="glass-tile glass-tile-dot bottom-0 left-8 h-4 w-4 [--z:30px] [animation-delay:-3s]" />
        </div>
      </div>
    </section>
  );
}
