import Image, { type ImageProps } from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "cn";

/** Hosts listed under images.remotePatterns in next.config.ts. */
const OPTIMIZED_HOSTS = new Set(["images.unsplash.com"]);

function isOptimizable(src: string): boolean {
  try {
    return OPTIMIZED_HOSTS.has(new URL(src).hostname);
  } catch {
    return false;
  }
}

type RemoteImageProps = Omit<ImageProps, "src" | "fill"> & {
  src: string | null | undefined;
  /** Shown instead of the image when src is missing. */
  fallback?: React.ReactNode;
};

/**
 * next/image for user-supplied URLs: hosts that aren't allowlisted are served
 * unoptimized (next/image would otherwise throw), and a missing src shows a fallback.
 * Always fills its (relatively positioned) parent.
 */
export function RemoteImage({ src, fallback, className, alt, ...props }: RemoteImageProps) {
  if (!src) {
    return (
      fallback ?? (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-brand-lavender to-zinc-100 text-brand-primary/50">
          <ImageIcon className="h-8 w-8" aria-hidden />
        </div>
      )
    );
  }
  return <Image src={src} alt={alt} fill unoptimized={!isOptimizable(src)} className={cn(className)} {...props} />;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** Initials on a tinted background, for providers without an avatar. */
export function InitialsFallback({ name, className }: { name: string; className?: string }) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex items-center justify-center bg-brand-lavender font-bold text-brand-primary",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
