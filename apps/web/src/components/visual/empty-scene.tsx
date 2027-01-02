import type { ReactNode } from "react";
import { Diorama, EmptyBoxScene } from "./diorama";

/** An empty list: the open box, and what to say about it. */
export function EmptyScene({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-brand-lavender-border bg-white/70 px-6 pt-6 pb-10 text-center text-sm text-brand-muted">
      <Diorama size="sm">
        <EmptyBoxScene />
      </Diorama>
      <div className="max-w-md">{children}</div>
    </div>
  );
}
