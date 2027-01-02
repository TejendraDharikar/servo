import { RefreshWhenAwake } from "./refresh-when-awake";

/** Shown in place of a home-page section when its data couldn't be loaded. */
export function SectionUnavailable({ what }: { what: string }) {
  return (
    <p className="rounded-xl border border-dashed border-zinc-200 bg-white/60 p-8 text-center text-sm text-brand-muted">
      {what} are unavailable right now. Please check back shortly.
      <RefreshWhenAwake />
    </p>
  );
}

/** Runs a fetch for a server component, returning null instead of throwing. */
export async function loadOrNull<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    console.error("Home section failed to load:", error);
    return null;
  }
}
