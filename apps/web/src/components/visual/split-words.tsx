"use client";

import { Fragment, useEffect, useRef, type CSSProperties } from "react";

interface SplitWordsProps {
  text: string;
  /** Draw the words as the heading's highlighted words (italic serif, brand gradient). */
  accent?: boolean;
  /** How many words come before these in the same heading, so the stagger carries on. */
  offset?: number;
}

/**
 * Words that flip up into place in 3D, one after another, the first time they scroll into view.
 * Only hidden beforehand where scripts run and the visitor hasn't asked for less motion (see
 * globals.css), so the text is always there to read.
 */
export function SplitWords({ text, accent = false, offset = 0 }: SplitWordsProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.inview = "";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span ref={ref} data-split="">
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="split-word">
            <span
              className={`split-inner ${accent ? "text-gradient" : ""}`}
              style={{ "--i": i + offset } as CSSProperties}
            >
              {word}
            </span>
          </span>
          {i < words.length - 1 && " "}
        </Fragment>
      ))}
    </span>
  );
}
