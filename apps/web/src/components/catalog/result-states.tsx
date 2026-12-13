import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";

/** Placeholder cards shown while the first page loads. */
export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading results">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 aspect-[16/10] rounded-lg bg-zinc-100" />
          <div className="mb-2 h-3 w-1/3 rounded bg-zinc-100" />
          <div className="mb-3 h-4 w-3/4 rounded bg-zinc-200" />
          <div className="mb-1.5 h-3 w-full rounded bg-zinc-100" />
          <div className="h-3 w-2/3 rounded bg-zinc-100" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-white p-12 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mb-2 text-lg font-bold text-brand-text">Couldn&apos;t load results</h3>
      <p className="mx-auto mb-6 max-w-md text-sm text-brand-muted">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-primary-hover active:scale-95 transition-all"
      >
        <RotateCcw className="h-4 w-4" />
        <span>Try again</span>
      </button>
    </div>
  );
}

export function LoadMoreButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <div className="mt-8 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 py-2.5 text-sm font-semibold text-brand-text shadow-2xs hover:bg-zinc-50 disabled:opacity-60"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{loading ? "Loading…" : "Load more"}</span>
      </button>
    </div>
  );
}
