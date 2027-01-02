import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";

/** A card with Servo's mark on its back. Inside `<Scene enter="flip">` it turns over to its front. */
export function FlipCard({ children }: { children: ReactNode }) {
  return (
    <div className="flip-card">
      <div className="flip-body">
        <div className="flip-front">{children}</div>
        <div aria-hidden className="flip-back">
          <LogoMark className="h-16 w-16" />
        </div>
      </div>
    </div>
  );
}
