import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SplitWords } from "@/components/visual/split-words";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  /** The highlighted words after the title, e.g. "service categories". */
  accent?: string;
  description?: React.ReactNode;
  /** A link beside the heading, e.g. "View all services". */
  action?: { href: string; label: string };
  align?: "left" | "center";
  /** For the section's aria-labelledby. */
  id?: string;
}

/** The label, heading and short intro every home section starts with. */
export function SectionHeading({ eyebrow, title, accent, description, action, align = "left", id }: SectionHeadingProps) {
  const centered = align === "center";
  return (
    <div
      className={
        centered
          ? "mx-auto mb-12 max-w-2xl text-center md:mb-16"
          : "mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end md:mb-12"
      }
    >
      <div className={centered ? "" : "max-w-2xl"}>
        <span className={`eyebrow mb-3 ${centered ? "eyebrow-center" : ""}`}>{eyebrow}</span>
        <h2 id={id} className="text-title text-brand-text">
          <HeadingWords title={title} accent={accent} />
        </h2>
        {description && <p className="mt-3 text-base text-brand-muted sm:text-lg">{description}</p>}
      </div>
      {action && (
        <Link
          href={action.href}
          className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-brand-lavender-border bg-white px-4 py-2 text-sm font-semibold text-brand-primary shadow-2xs hover:border-brand-primary hover:bg-brand-lavender sm:self-auto"
        >
          {action.label}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

/** A heading's words, flipping into place in 3D, with the highlighted words last. */
export function HeadingWords({ title, accent }: { title: string; accent?: string }) {
  return (
    <>
      <SplitWords text={title} />
      {accent && (
        <>
          {" "}
          <SplitWords text={accent} accent offset={title.split(/\s+/).filter(Boolean).length} />
        </>
      )}
    </>
  );
}
