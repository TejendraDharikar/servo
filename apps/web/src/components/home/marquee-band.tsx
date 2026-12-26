import { Sparkle } from "lucide-react";

const FRONT = ["Deep cleaning", "Plumbing", "Electrical", "Painting", "Moving help", "Appliance repair"];
const BACK = ["Monthly rooms", "Nightly stays", "Verified hosts", "Prices up front", "Real reviews", "Book in minutes"];

/** One ribbon: the words twice over, so sliding it by half loops without a seam. */
function Ribbon({ words, className, reverse = false }: { words: string[]; className: string; reverse?: boolean }) {
  const run = [...words, ...words];
  return (
    <div className={`marquee-ribbon ${className}`}>
      <div className={`marquee-track ${reverse ? "marquee-reverse" : ""}`}>
        {[0, 1].map((copy) => (
          <span key={copy} className="flex shrink-0 items-center">
            {run.map((word, i) => (
              <span key={`${copy}-${i}`} className="flex items-center">
                <span className="px-6 font-heading text-2xl font-bold tracking-tight whitespace-nowrap sm:px-8 sm:text-4xl">
                  {word}
                </span>
                <Sparkle className="h-5 w-5 shrink-0 fill-current opacity-70 sm:h-6 sm:w-6" />
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Two ribbons of what Servo offers, crossing at an angle and tilted back in 3D, sliding in
 * opposite directions. Decoration only: everything on it is said elsewhere on the page.
 */
export function MarqueeBand() {
  return (
    <div aria-hidden className="marquee-band relative overflow-hidden bg-white py-16 sm:py-20">
      <Ribbon words={BACK} className="marquee-back bg-brand-lavender text-brand-primary" reverse />
      <Ribbon
        words={FRONT}
        className="marquee-front bg-gradient-to-r from-brand-primary via-[#7c4ddb] to-[#4c2f8e] text-white shadow-2xl shadow-brand-primary/30"
      />
    </div>
  );
}
