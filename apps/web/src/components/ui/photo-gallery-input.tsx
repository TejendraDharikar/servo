"use client";

import { useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { cn } from "cn";
import { RemoteImage } from "@/components/ui/remote-image";
import { uploadPhoto } from "@/lib/photo-upload";

interface PhotoGalleryInputProps {
  /** Id of the file input, so a label or test can find it. */
  id: string;
  label: string;
  /** Photo addresses in order; the first is the cover. */
  value: string[];
  onChange: (photos: string[]) => void;
  max: number;
  hint?: string;
  error?: string;
  /** Called while photos are uploading, so the form can wait for them. */
  onUploadingChange?: (uploading: boolean) => void;
}

const tool =
  "inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-zinc-700 shadow-sm hover:bg-white hover:text-brand-primary disabled:opacity-40";

/**
 * Several photos, in order: choose some from the device (each is resized and uploaded), then
 * move them, make one the cover, or remove them.
 */
export function PhotoGalleryInput({ id, label, value, onChange, max, hint, error, onUploadingChange }: PhotoGalleryInputProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const messageId = useId();
  const message = uploadError ?? error;
  const room = max - value.length;

  async function choose(files: File[]) {
    if (files.length === 0) return;
    const chosen = files.slice(0, room);
    setUploadError(files.length > room ? `Only ${max} photos fit: the first ${room} were added.` : null);
    setUploading(chosen.length);
    onUploadingChange?.(true);
    // Other controls are disabled meanwhile, so `value` can't change under us.
    const added: string[] = [];
    try {
      for (const file of chosen) {
        try {
          added.push(await uploadPhoto(file));
          onChange([...value, ...added]);
        } catch (err) {
          setUploadError(err instanceof Error ? err.message : "Couldn't upload that photo.");
        }
        setUploading((n) => n - 1);
      }
    } finally {
      setUploading(0);
      onUploadingChange?.(false);
      // Lets the same files be chosen again after an error.
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const move = (from: number, to: number) => {
    const next = [...value];
    const [photo] = next.splice(from, 1);
    next.splice(to, 0, photo);
    onChange(next);
  };
  const busy = uploading > 0;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium leading-none">{label}</span>
        <span className="text-xs text-muted-foreground">
          {value.length} of {max}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={label}>
        {value.map((src, i) => (
          <li key={src} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
            <RemoteImage src={src} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} sizes="200px" className="object-cover" />
            {i === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-brand-primary px-2 py-0.5 text-[11px] font-semibold text-white">
                Cover
              </span>
            )}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
              <div className="flex gap-1">
                <button type="button" className={tool} disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className={tool}
                  disabled={busy || i === value.length - 1}
                  onClick={() => move(i, i + 1)}
                  aria-label={`Move photo ${i + 1} later`}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex gap-1">
                {i > 0 && (
                  <button type="button" className={tool} disabled={busy} onClick={() => move(i, 0)} aria-label={`Make photo ${i + 1} the cover`} title="Make cover">
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  className={cn(tool, "hover:text-red-600")}
                  disabled={busy}
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                  aria-label={`Remove photo ${i + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <li key={`uploading-${i}`} className="flex aspect-[4/3] items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
            <Loader2 className="h-5 w-5 animate-spin text-brand-primary" aria-label="Uploading" />
          </li>
        ))}
        {room > uploading && (
          <li>
            <label
              htmlFor={id}
              className={cn(
                "flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-zinc-300 text-sm font-semibold text-zinc-600 hover:border-brand-primary hover:text-brand-primary focus-within:ring-2 focus-within:ring-ring",
                busy && "pointer-events-none opacity-50",
              )}
            >
              <ImagePlus className="h-5 w-5" />
              {value.length === 0 ? "Add photos" : "Add more"}
              <input
                ref={fileInput}
                id={id}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                aria-describedby={message || hint ? messageId : undefined}
                onChange={(event) => choose([...(event.target.files ?? [])])}
              />
            </label>
          </li>
        )}
      </ul>
      {message ? (
        <p id={messageId} role="alert" className="mt-1.5 text-xs text-red-600">
          {message}
        </p>
      ) : (
        hint && (
          <p id={messageId} className="mt-1.5 text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
