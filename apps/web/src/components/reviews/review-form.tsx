"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormAlert, TextareaField } from "@/components/auth/form-field";
import { useCreateReview, useUpdateReview } from "@/hooks/use-bookings";
import { ApiError } from "@/lib/api-client";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { StarRatingInput } from "./star-rating-input";

const COMMENT_MAX = 1000;

const reviewSchema = z.object({
  rating: z
    .number({ error: "Choose a rating from 1 to 5 stars." })
    .int()
    .min(1, "Choose a rating from 1 to 5 stars.")
    .max(5, "Choose a rating from 1 to 5 stars."),
  comment: z.string().trim().max(COMMENT_MAX, `Keep the review under ${COMMENT_MAX} characters.`),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;
const FIELDS = ["rating", "comment"] as const;

interface ReviewFormProps {
  bookingId: string;
  providerName: string;
  /** The review being edited; without it the form writes a new one. */
  existing?: { rating: number; comment: string | null };
  /** Called after a successful edit, or when the edit is cancelled. */
  onDone?: () => void;
}

/**
 * Shown to the customer on a completed booking they haven't reviewed yet, or, with
 * `existing`, to change the review they wrote.
 */
export function ReviewForm({ bookingId, providerName, existing, onDone }: ReviewFormProps) {
  const createReview = useCreateReview(bookingId);
  const updateReview = useUpdateReview(bookingId);
  const editing = existing !== undefined;
  const mutation = editing ? updateReview : createReview;
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: existing?.rating, comment: existing?.comment ?? "" },
  });

  const submit = handleSubmit(async ({ rating, comment }) => {
    try {
      await mutation.mutateAsync({ rating, comment: comment || null });
      onDone?.();
    } catch (error) {
      applyApiFieldErrors(error, setError, FIELDS);
    }
  });

  // A 409 means it was already reviewed; the booking refetches and the form disappears.
  const alreadyReviewed = !editing && createReview.error instanceof ApiError && createReview.error.status === 409;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <h2 id="review-heading" className="text-base font-bold text-brand-text">
          {editing ? "Edit your review" : `How did ${providerName} do?`}
        </h2>
        <p className="text-sm text-brand-muted">
          {editing
            ? "The changed review shows on their profile, marked as edited."
            : "Your review appears on their public profile with your name."}
        </p>
      </div>
      {!alreadyReviewed && <FormAlert message={mutation.error?.message} />}

      <Controller
        control={control}
        name="rating"
        render={({ field }) => (
          <StarRatingInput name="rating" value={field.value} onChange={field.onChange} error={errors.rating?.message} />
        )}
      />

      <TextareaField
        id="comment"
        label="Comments (optional)"
        placeholder="What went well? Anything they could improve?"
        maxLength={COMMENT_MAX}
        error={errors.comment?.message}
        {...register("comment")}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {editing ? (mutation.isPending ? "Saving…" : "Save changes") : mutation.isPending ? "Posting…" : "Post review"}
        </button>
        {editing && (
          <button
            type="button"
            onClick={onDone}
            disabled={mutation.isPending}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
