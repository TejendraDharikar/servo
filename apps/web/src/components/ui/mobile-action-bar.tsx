"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const noSubscription = () => () => {};

/**
 * A bar pinned to the bottom of the screen on phones and tablets, for a page's main action
 * when it sits far down the page. It slides away while the element `targetId` is on screen,
 * so the same button never shows twice. Hidden from lg up, where the action is in a sidebar.
 * Rendered into <body>: an ancestor with a transform (such as a page's entrance animation)
 * would otherwise pin it to that ancestor instead of the screen.
 */
export function MobileActionBar({ targetId, children }: { targetId: string; children: React.ReactNode }) {
  const [targetVisible, setTargetVisible] = useState(false);
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setTargetVisible(entry.isIntersecting), {
      rootMargin: "0px 0px -80px 0px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  const bar = (
    <div
      inert={targetVisible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur transition-transform duration-200 lg:hidden ${
        targetVisible ? "translate-y-full" : ""
      }`}
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">{children}</div>
    </div>
  );

  return (
    <>
      {/* Room at the end of the page, so the bar never covers the last of it. */}
      <div aria-hidden="true" className="h-16 lg:hidden" />
      {inBrowser && createPortal(bar, document.body)}
    </>
  );
}
