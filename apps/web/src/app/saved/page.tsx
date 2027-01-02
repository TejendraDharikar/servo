"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { ProviderCard } from "@/components/cards/provider-card";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { RoomCard } from "@/components/rentals/room-card";
import { useSaved } from "@/hooks/use-saved";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { FlipCard } from "@/components/cards/flip-card";
import { AppBanner } from "@/components/visual/app-banner";
import { Diorama, SavedScene } from "@/components/visual/diorama";
import { EmptyScene } from "@/components/visual/empty-scene";
import { Scene } from "@/components/visual/scene";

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
      <AppBanner
        eyebrow="Your list"
        title="Saved"
        description={
          <>
            Pros and rooms you&apos;ve saved with the{" "}
            <Heart className="inline h-4 w-4 align-[-2px]" aria-label="heart" />. Only you can see this list.
          </>
        }
        scene={
          <Diorama size="sm">
            <SavedScene />
          </Diorama>
        }
      />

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
              <Scene enter="flip" results className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {saved.data.providers.map((provider) => (
                  <FlipCard key={provider.id}>
                    <ProviderCard provider={provider} />
                  </FlipCard>
                ))}
              </Scene>
            )}
          </section>

          <section aria-labelledby="saved-rooms">
            <h2 id="saved-rooms" className="mb-4 text-xl font-bold">
              Rooms <span className="text-base font-medium text-brand-muted">({saved.data.rooms.length})</span>
            </h2>
            {saved.data.rooms.length === 0 ? (
              <Empty href="/rooms" what="rooms" />
            ) : (
              <Scene enter="door" results className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {saved.data.rooms.map((room) => (
                  <div key={room.id} className="grid">
                    <RoomCard room={room} />
                  </div>
                ))}
              </Scene>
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
    <EmptyScene>
      No saved {what} yet.{" "}
      <Link href={href} className="font-semibold text-brand-primary hover:underline">
        Browse {what}
      </Link>{" "}
      and tap the heart to keep one here.
    </EmptyScene>
  );
}
