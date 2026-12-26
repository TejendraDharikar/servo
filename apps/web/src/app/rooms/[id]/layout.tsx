import { cache } from "react";
import type { Metadata } from "next";
import type { RoomListingDto } from "@servo/contracts";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { ROOM_TYPE_LABEL, perUnit } from "@/lib/rentals";
import { NO_INDEX, snippet } from "@/lib/site";
import { breadcrumbJsonLd, JsonLd, roomJsonLd } from "@/components/seo/json-ld";

// The page itself loads the room in the browser; this only gives it a title and a link preview.
/** null: there's no such room; undefined: the API couldn't be reached. Fetched once per request. */
const loadRoom = cache(
  (id: string): Promise<RoomListingDto | null | undefined> =>
    apiFetch<RoomListingDto>(`/rooms/${encodeURIComponent(id)}`, { next: { revalidate: 300 } }).catch((error) =>
      error instanceof ApiError && error.status === 404 ? null : undefined,
    ),
);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const room = await loadRoom(id);
  if (room === null) return { title: "Room not found", robots: NO_INDEX };
  // The API is unreachable: a plain title, and let the page show what's wrong.
  if (!room) return { title: "Room to rent" };

  const title = `${room.title} · ${ROOM_TYPE_LABEL[room.roomType]} in ${room.area}`;
  const description = snippet(`${formatPrice(room.price)}${perUnit(room.stayType)}. ${room.description}`);
  // A response cached before rooms had several photos has only the cover.
  const photos = room.photos ?? (room.photoUrl ? [room.photoUrl] : []);
  return {
    title,
    description,
    alternates: { canonical: `/rooms/${id}` },
    openGraph: {
      title,
      description,
      url: `/rooms/${id}`,
      images: photos.map((url, i) => ({ url, alt: i === 0 ? room.title : `${room.title}, photo ${i + 1}` })),
    },
  };
}

/** The page itself is drawn in the browser; this adds what search engines read about the room. */
export default async function RoomLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const room = await loadRoom((await params).id);
  return (
    <>
      {room && !room.takenDown && room.isActive && (
        <JsonLd
          data={[
            { "@context": "https://schema.org", ...roomJsonLd(room) },
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Rooms", path: "/rooms" },
              { name: room.title, path: `/rooms/${room.id}` },
            ]),
          ]}
        />
      )}
      {children}
    </>
  );
}
