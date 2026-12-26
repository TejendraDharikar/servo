"use client";

import { useEffect } from "react";

/**
 * Tilts anything marked `data-tilt` towards the mouse, in 3D. One listener for the whole page,
 * so server-rendered cards opt in with an attribute; the value is the most it leans, in degrees
 * (default 7). Only for a mouse, and never when the visitor asks for less motion: on touch screens
 * the cards stay flat.
 *
 * It only sets CSS variables (--rx, --ry for the lean, --gx, --gy for the glare) and
 * `data-tilting`; globals.css turns them into the transform.
 */
export function TiltLayer() {
  useEffect(() => {
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active: HTMLElement | null = null;
    let point = { x: 0, y: 0 };
    let frame = 0;

    const release = (el: HTMLElement) => {
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
      delete el.dataset.tilting;
    };

    const draw = () => {
      frame = 0;
      if (!active) return;
      const box = active.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const px = Math.min(1, Math.max(0, (point.x - box.left) / box.width));
      const py = Math.min(1, Math.max(0, (point.y - box.top) / box.height));
      const most = Number(active.dataset.tilt) || 7;
      active.style.setProperty("--rx", `${((0.5 - py) * most * 2).toFixed(2)}deg`);
      active.style.setProperty("--ry", `${((px - 0.5) * most * 2).toFixed(2)}deg`);
      active.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      active.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      active.dataset.tilting = "";
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !mouse.matches || reduced.matches) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tilt]") : null;
      if (active && active !== target) release(active);
      active = target;
      if (!active) return;
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onLeave = () => {
      if (active) release(active);
      active = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      onLeave();
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return null;
}
