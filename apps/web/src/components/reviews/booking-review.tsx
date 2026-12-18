"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { BookingDto } from "@servo/contracts";
import { FormAlert, TextareaField } from "@/components/auth/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteReview, useRemoveReviewReply, useReplyToReview } from "@/hooks/use-bookings";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { ReviewForm } from "./review-form";
import { ReviewItem } from "./review-item";

const REPLY_MAX = 1000;

const primaryButton =
  "rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-brand-primary-hover disabled:opacity-50";
const secondaryButton =
  "rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50";
const dangerButton =
  "rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50";

type Review = NonNullable<BookingDto["review"]>;

/** A booking's review: the customer can change or delete it, the provider can reply. */
export function BookingReview({ booking, viewer }: { booking: BookingDto & { review: Review }; viewer: "customer" | "provider" }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete" | "reply">("view");
  const { review } = booking;

  if (mode === "edit") {
    return (
      <ReviewForm
        bookingId={booking.id}
        providerName={booking.provider.name}
        existing={{ rating: review.rating, comment: review.comment }}
        onDone={() => setMode("view")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="review-heading" className="text-base font-bold text-brand-text">
          {viewer === "customer" ? "Your review" : `${booking.customer.name}'s review`}
        </h2>
        {booking.canEditReview && mode !== "reply" && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode("edit")} className={secondaryButton}>
              Edit
            </button>
            <button type="button" onClick={() => setMode("confirm-delete")} className={dangerButton}>
              Delete
            </button>
          </div>
        )}
      </div>

      <ReviewItem
        {...review}
        replyAuthor={viewer === "provider" ? "you" : booking.provider.name}
        reply={mode === "reply" ? null : review.reply}
      />

      <ConfirmDelete booking={booking} open={mode === "confirm-delete"} onClose={() => setMode("view")} />

      {booking.canReplyToReview &&
        (mode === "reply" ? (
          <ReplyForm bookingId={booking.id} customerName={booking.customer.name} existing={review.reply} onDone={() => setMode("view")} />
        ) : (
          <ProviderReplyActions bookingId={booking.id} hasReply={review.reply !== null} onReply={() => setMode("reply")} />
        ))}
    </div>
  );
}

function ConfirmDelete({ booking, open, onClose }: { booking: BookingDto; open: boolean; onClose: () => void }) {
  const remove = useDeleteReview(booking.id);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your review?</DialogTitle>
          <DialogDescription>
            It comes off {booking.provider.name}&apos;s profile, along with any reply. You can write a new one afterwards.
          </DialogDescription>
        </DialogHeader>
        {remove.error && (
          <p role="alert" className="text-sm text-red-700">
            {remove.error.message}
          </p>
        )}
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
          >
            Keep it
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined)}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {remove.isPending ? "Deleting…" : "Delete review"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProviderReplyActions({ bookingId, hasReply, onReply }: { bookingId: string; hasReply: boolean; onReply: () => void }) {
  const removeReply = useRemoveReviewReply(bookingId);
  if (!hasReply) {
    return (
      <div>
        <button type="button" onClick={onReply} className={secondaryButton}>
          Reply publicly
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <FormAlert message={removeReply.error?.message} />
      <div className="flex gap-2">
        <button type="button" onClick={onReply} className={secondaryButton}>
          Edit reply
        </button>
        <button type="button" disabled={removeReply.isPending} onClick={() => removeReply.mutate(undefined)} className={dangerButton}>
          {removeReply.isPending ? "Removing…" : "Remove reply"}
        </button>
      </div>
    </div>
  );
}

const replySchema = z.object({
  reply: z.string().trim().min(1, "Write a reply.").max(REPLY_MAX, `Keep the reply under ${REPLY_MAX} characters.`),
});

function ReplyForm({
  bookingId,
  customerName,
  existing,
  onDone,
}: {
  bookingId: string;
  customerName: string;
  existing: string | null;
  onDone: () => void;
}) {
  const replyToReview = useReplyToReview(bookingId);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.infer<typeof replySchema>>({
    resolver: zodResolver(replySchema),
    defaultValues: { reply: existing ?? "" },
  });

  const submit = handleSubmit(async ({ reply }) => {
    try {
      await replyToReview.mutateAsync({ reply });
      onDone();
    } catch (error) {
      applyApiFieldErrors(error, setError, ["reply"]);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormAlert message={replyToReview.error?.message} />
      <TextareaField
        id="reply"
        label={existing ? "Your reply" : `Reply to ${customerName.split(" ")[0]}`}
        hint={existing ? undefined : "Everyone can see it under the review on your profile. We'll email them that you replied."}
        placeholder="Thank them, or explain what happened."
        maxLength={REPLY_MAX}
        error={errors.reply?.message}
        autoFocus
        {...register("reply")}
      />
      <div className="flex gap-2">
        <button type="submit" disabled={replyToReview.isPending} className={primaryButton}>
          {replyToReview.isPending ? "Posting…" : existing ? "Save reply" : "Post reply"}
        </button>
        <button type="button" disabled={replyToReview.isPending} onClick={onDone} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
