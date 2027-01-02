"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface SceneProps {
  children: ReactNode;
  /** How each child comes in, in 3D. The movements are in app/scenes.css. */
  enter: "door" | "deal" | "flip" | "stand" | "unfold" | "land" | "tip";
  /** A long grid of results, three to a row: quicker, and each row starts its own ripple. */
  results?: boolean;
  as?: "div" | "ol" | "ul";
  className?: string;
}

/**
 * Brings its children in, in 3D, as each one scrolls into view, and lets anything that loops inside
 * them (`.scene-loop`) move only while the scene is on screen.
 *
 * It only sets attributes: `data-ready` once it's watching, `data-inview` on a child that has been
 * seen, and `data-playing` while on screen. Children are hidden beforehand only where scripts run
 * and motion is welcome, and they show anyway if this never starts.
 */
export function Scene({ children, enter, as = "div", results = false, className }: SceneProps) {
  const Tag = as;
  const ref = useRef<HTMLDivElement & HTMLOListElement & HTMLUListElement>(null);

  useEffect(() => {
    const scene = ref.current;
    if (!scene) return;

    const arrivals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.inview = "";
          arrivals.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    const watchChildren = () => {
      for (const child of scene.children) {
        if (!("inview" in (child as HTMLElement).dataset)) arrivals.observe(child);
      }
    };
    watchChildren();

    // Cards can be swapped for newer ones when the page refreshes its data.
    const swaps = new MutationObserver(watchChildren);
    swaps.observe(scene, { childList: true });

    const onScreen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) scene.dataset.playing = "";
      else delete scene.dataset.playing;
    });
    onScreen.observe(scene);

    scene.dataset.ready = "";
    return () => {
      arrivals.disconnect();
      swaps.disconnect();
      onScreen.disconnect();
    };
  }, []);

  return (
    <Tag ref={ref} data-scene={enter} data-results={results || undefined} className={className}>
      {children}
    </Tag>
  );
}
