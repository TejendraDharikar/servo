import { Neighborhood } from "./neighborhood";
import { HeadingWords } from "@/components/home/section-heading";

interface PageHeroProps {
  eyebrow: string;
  title: string;
  /** The highlighted words after the title. */
  accent?: string;
  description: React.ReactNode;
  /** The 3D scene beside the title on wide screens: a `Diorama`. */
  scene: React.ReactNode;
  /** Buttons or links under the description. */
  children?: React.ReactNode;
}

/**
 * The banner at the top of a search page: the neighbourhood by day behind the title, and a
 * small 3D scene of what the page is for.
 */
export function PageHero({ eyebrow, title, accent, description, scene, children }: PageHeroProps) {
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

        <div className="hidden [--halo:rgb(255_255_255/0.96)] md:block lg:mr-6">{scene}</div>
      </div>
    </section>
  );
}
