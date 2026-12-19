import type { Metadata } from "next";
import type { RoomListingDto } from "@servo/contracts";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { ROOM_TYPE_LABEL, perUnit } from "@/lib/rentals";
import { NO_INDEX, snippet } from "@/lib/site";

// The page itself loads the room in the browser; this only gives it a title and a link preview.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const room = await apiFetch<RoomListingDto>(`/rooms/${encodeURIComponent(id)}`, { next: { revalidate: 300 } }).catch(
    (error) => (error instanceof ApiError && error.status === 404 ? null : undefined),
  );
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

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
