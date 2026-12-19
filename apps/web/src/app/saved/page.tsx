"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { ProviderCard } from "@/components/cards/provider-card";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { RoomCard } from "@/components/rentals/room-card";
import { useSaved } from "@/hooks/use-saved";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";

export default function SavedPage() {
  return (
    <PageShell width="max-w-6xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Saved />
      </Suspense>
    </PageShell>
  );
}

function Saved() {
  const { user, isLoading } = useRequireSignIn();
  const saved = useSaved(Boolean(user));

  if (isLoading || !user) return <CenteredSpinner />;

  return (
    <div className="space-y-10">
      <div>
        <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Your list</span>
        <h1 className="text-3xl font-extrabold tracking-tight">Saved</h1>
        <p className="mt-1 text-sm text-brand-muted">
          Pros and rooms you&apos;ve saved with the <Heart className="inline h-3.5 w-3.5 align-[-2px]" aria-label="heart" />.
          Only you can see this list.
        </p>
      </div>

      {saved.isError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {saved.error.message}
        </p>
      ) : !saved.data ? (
        <CenteredSpinner />
      ) : (
        <>
          <section aria-labelledby="saved-pros">
            <h2 id="saved-pros" className="mb-4 text-xl font-bold">
              Pros <span className="text-base font-medium text-brand-muted">({saved.data.providers.length})</span>
            </h2>
            {saved.data.providers.length === 0 ? (
              <Empty href="/providers" what="pros" />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {saved.data.providers.map((provider) => (
                  <ProviderCard key={provider.id} provider={provider} />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="saved-rooms">
            <h2 id="saved-rooms" className="mb-4 text-xl font-bold">
              Rooms <span className="text-base font-medium text-brand-muted">({saved.data.rooms.length})</span>
            </h2>
            {saved.data.rooms.length === 0 ? (
              <Empty href="/rooms" what="rooms" />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {saved.data.rooms.map((room) => (
                  <RoomCard key={room.id} room={room} />
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-brand-muted">
              A saved room that its host hides, or that&apos;s taken down, is left off until it&apos;s back.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function Empty({ href, what }: { href: string; what: string }) {
  return (
    <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-brand-muted">
      No saved {what} yet.{" "}
      <Link href={href} className="font-semibold text-brand-primary hover:underline">
        Browse {what}
      </Link>{" "}
      and tap the heart to keep one here.
    </p>
  );
}
