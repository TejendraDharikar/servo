"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormAlert, TextareaField } from "@/components/auth/form-field";
import { useCreateReview } from "@/hooks/use-bookings";
import { ApiError } from "@/lib/api-client";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { StarRatingInput } from "./star-rating-input";

const COMMENT_MAX = 1000;

const reviewSchema = z.object({
  rating: z
    .number({ required_error: "Choose a rating from 1 to 5 stars." })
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
}

/** Shown to the customer on a completed booking they haven't reviewed yet. */
export function ReviewForm({ bookingId, providerName }: ReviewFormProps) {
  const createReview = useCreateReview(bookingId);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: undefined, comment: "" },
  });

  const submit = handleSubmit(async ({ rating, comment }) => {
    try {
      await createReview.mutateAsync({ rating, comment: comment || null });
    } catch (error) {
      applyApiFieldErrors(error, setError, FIELDS);
    }
  });

  // A 409 means it was already reviewed; the booking refetches and the form disappears.
  const alreadyReviewed = createReview.error instanceof ApiError && createReview.error.status === 409;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-brand-text">How did {providerName} do?</h2>
        <p className="text-sm text-brand-muted">Your review appears on their public profile with your name.</p>
      </div>
      {!alreadyReviewed && <FormAlert message={createReview.error?.message} />}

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

      <button
        type="submit"
        disabled={createReview.isPending}
        className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-brand-primary-hover disabled:opacity-50"
      >
        {createReview.isPending ? "Posting…" : "Post review"}
      </button>
    </form>
  );
}
