import type { ReactNode } from "react";

/** An icon on the faces of a small cube. It rolls in with its card, and again on `.group:hover`. */
export function IconCube({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden className={`icon-cube ${className}`}>
      <span className="icon-cube-body">
        <span className="icon-cube-face icon-cube-front">{children}</span>
        <span className="icon-cube-face icon-cube-right">{children}</span>
        <span className="icon-cube-face icon-cube-back">{children}</span>
        <span className="icon-cube-face icon-cube-left">{children}</span>
        <span className="icon-cube-face icon-cube-top" />
      </span>
    </span>
  );
}
