"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { cn } from "cn";
import { RemoteImage } from "@/components/ui/remote-image";
import { uploadPhoto } from "@/lib/photo-upload";

interface PhotoInputProps {
  /** Id of the file input, so a label or test can find it. */
  id: string;
  label: string;
  /** The photo's address, or "" for none. */
  value: string;
  onChange: (url: string) => void;
  hint?: string;
  error?: string;
  /** Shape of the preview. */
  shape?: "landscape" | "square";
  /** Shown in the preview when there's no photo. */
  fallback?: React.ReactNode;
  /** Called while a photo is uploading, so the form can wait for it. */
  onUploadingChange?: (uploading: boolean) => void;
}

/** Choose a photo from the device: it's resized, uploaded, and its address handed to the form. */
export function PhotoInput({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  shape = "landscape",
  fallback,
  onUploadingChange,
}: PhotoInputProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const messageId = useId();
  const message = uploadError ?? error;

  async function choose(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadPhoto(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Couldn't upload that photo.");
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
      // Lets the same file be chosen again after an error.
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-medium leading-none">{label}</span>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "relative shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100",
            shape === "square" ? "h-20 w-20 rounded-2xl" : "aspect-[16/10] w-40 rounded-lg",
          )}
        >
          <RemoteImage src={value || null} alt={`${label} preview`} sizes="160px" className="object-cover" fallback={fallback} />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-5 w-5 animate-spin text-brand-primary" aria-label="Uploading" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={id}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 focus-within:ring-2 focus-within:ring-ring",
              uploading && "pointer-events-none opacity-50",
            )}
          >
            <ImagePlus className="h-4 w-4" />
            {uploading ? "Uploading…" : value ? "Replace photo" : "Upload photo"}
            <input
              ref={fileInput}
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading}
              aria-describedby={message || hint ? messageId : undefined}
              onChange={(event) => choose(event.target.files?.[0])}
            />
          </label>
          {value && !uploading && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </button>
          )}
        </div>
      </div>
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
