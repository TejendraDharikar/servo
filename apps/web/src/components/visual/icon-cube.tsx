import type { ReactNode } from "react";

interface IconCubeProps {
  children: ReactNode;
  tone?: "brand" | "amber" | "emerald";
  size?: "sm" | "md";
}

/** An icon on the faces of a small cube. It rolls in with its card, and again on `.group:hover`. */
export function IconCube({ children, tone = "brand", size = "md" }: IconCubeProps) {
  return (
    <span aria-hidden data-tone={tone} data-size={size} className="icon-cube">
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
