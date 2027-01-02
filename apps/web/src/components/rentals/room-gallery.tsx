"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { RemoteImage } from "@/components/ui/remote-image";

const arrow =
  "absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow-md hover:bg-white sm:flex";

/**
 * A room's photos: swipe (or scroll) between them, use the arrows or pick a thumbnail.
 * Built on CSS scroll snapping, so touch swiping and the keyboard work natively. Where the browser
 * can, the photos are like the walls of a room, and a swipe turns you round in it (app/scenes.css).
 */
export function RoomGallery({ photos, title }: { photos: string[]; title: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = photos.length;

  const show = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  if (count <= 1) {
    return (
      <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-zinc-100">
        <RemoteImage src={photos[0]} alt={title} sizes="(max-width: 1024px) 100vw, 700px" className="object-cover" priority />
      </div>
    );
  }

  return (
    <section aria-roledescription="carousel" aria-label={`Photos of ${title}`} className="space-y-2">
      <div className="relative">
        <div
          ref={track}
          tabIndex={0}
          onScroll={(event) => {
            const el = event.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex aspect-[16/9] snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl bg-[#1E1240] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((src, i) => (
            <div
              key={src}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              className="cube-slide relative h-full w-full shrink-0 snap-center"
            >
              <div className="cube-face relative h-full w-full">
                <RemoteImage
                  src={src}
                  alt={i === 0 ? title : `${title}, photo ${i + 1}`}
                  sizes="(max-width: 1024px) 100vw, 700px"
                  className="object-cover"
                  priority={i === 0}
                />
              </div>
            </div>
          ))}
        </div>
        {index > 0 && (
          <button type="button" className={cn(arrow, "left-3")} onClick={() => show(index - 1)} aria-label="Previous photo">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {index < count - 1 && (
          <button type="button" className={cn(arrow, "right-3")} onClick={() => show(index + 1)} aria-label="Next photo">
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
        <span aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
          {index + 1} / {count}
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {photos.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => show(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === index}
            className={cn(
              "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-opacity",
              i === index ? "border-brand-primary" : "border-transparent opacity-70 hover:opacity-100",
            )}
          >
            <RemoteImage src={src} alt="" sizes="80px" className="object-cover" />
          </button>
        ))}
      </div>
    </section>
  );
}
