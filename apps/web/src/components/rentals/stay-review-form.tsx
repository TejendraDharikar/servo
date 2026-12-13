"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { EyeOff } from "lucide-react";
import type { RentalDto } from "@servo/contracts";
import { FormAlert, TextareaField } from "@/components/auth/form-field";
import { StarRatingInput } from "@/components/reviews/star-rating-input";
import { useReviewStay } from "@/hooks/use-rentals";
import { ApiError } from "@/lib/api-client";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { formatDateTime } from "@/lib/format";

const COMMENT_MAX = 1000;

const schema = z.object({
  rating: z
    .number({ error: "Choose a rating from 1 to 5 stars." })
    .int()
    .min(1, "Choose a rating from 1 to 5 stars.")
    .max(5, "Choose a rating from 1 to 5 stars."),
  comment: z.string().trim().max(COMMENT_MAX, `Keep the review under ${COMMENT_MAX} characters.`),
});

type Values = z.infer<typeof schema>;

/** Shown to either side of an ended stay they haven't reviewed yet. */
export function StayReviewForm({ rental }: { rental: RentalDto }) {
  const reviewStay = useReviewStay(rental.id);
  const asHost = rental.viewerRole === "host";
  const other = asHost ? rental.renter.name : rental.host.name;
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { rating: undefined, comment: "" } });

  const submit = handleSubmit(async ({ rating, comment }) => {
    try {
      await reviewStay.mutateAsync({ rating, comment: comment || null });
    } catch (error) {
      applyApiFieldErrors(error, setError, ["rating", "comment"] as const);
    }
  });

  // A 409 means it was already reviewed or the window closed; the stay refetches and the form goes.
  const conflict = reviewStay.error instanceof ApiError && reviewStay.error.status === 409;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-brand-text">
          {asHost ? `How was ${other} as a guest?` : `How was your stay at ${rental.listing.title}?`}
        </h2>
        <p className="mt-1 flex gap-1.5 text-sm text-brand-muted">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {other} won&apos;t see your review until they&apos;ve written theirs, or until the review window closes
            {rental.reviewDeadline ? ` on ${formatDateTime(rental.reviewDeadline)}` : ""}.{" "}
            {asHost
              ? "Other hosts will see it when they reply to their requests."
              : "It then appears on the room's page with your first name."}
          </span>
        </p>
      </div>
      {!conflict && <FormAlert message={reviewStay.error?.message} />}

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
        placeholder={
          asHost ? "Were they respectful, tidy, easy to talk to?" : "How was the room, the place and the host?"
        }
        maxLength={COMMENT_MAX}
        error={errors.comment?.message}
        {...register("comment")}
      />

      <button
        type="submit"
        disabled={reviewStay.isPending}
        className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-brand-primary-hover disabled:opacity-50"
      >
        {reviewStay.isPending ? "Posting…" : "Post review"}
      </button>
    </form>
  );
}
