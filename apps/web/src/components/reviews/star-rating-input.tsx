"use client";

import { useState } from "react";
import { Star } from "lucide-react";

const LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];

interface StarRatingInputProps {
  name: string;
  value: number | undefined;
  onChange: (value: number) => void;
  error?: string;
}

/** Five radio buttons drawn as stars, so it works with the keyboard and screen readers. */
export function StarRatingInput({ name, value, onChange, error }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? value ?? 0;

  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-2 block text-sm font-medium leading-none">Your rating</legend>
      <div className="flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setHovered(null)}>
          {LABELS.map((label, index) => {
            const star = index + 1;
            return (
              <label
                key={star}
                className="cursor-pointer p-0.5 has-[:focus-visible]:rounded has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                onMouseEnter={() => setHovered(star)}
              >
                <input
                  type="radio"
                  name={name}
                  value={star}
                  checked={value === star}
                  onChange={() => onChange(star)}
                  className="sr-only"
                  aria-label={`${star} star${star > 1 ? "s" : ""}: ${label}`}
                />
                <Star
                  aria-hidden
                  className={`h-7 w-7 transition-colors ${
                    star <= shown ? "fill-amber-400 text-amber-400" : "text-zinc-300"
                  }`}
                />
              </label>
            );
          })}
        </div>
        <span className="text-sm text-brand-muted" aria-live="polite">
          {shown ? LABELS[shown - 1] : ""}
        </span>
      </div>
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
