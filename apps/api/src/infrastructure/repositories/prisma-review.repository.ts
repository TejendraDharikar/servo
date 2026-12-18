import { prisma, Prisma } from "@servo/database";
import type { ReviewRepository } from "../../application/ports/review-repository.port.js";
import { Review } from "../../domain/entities/review.entity.js";

type Tx = Prisma.TransactionClient;

/** Average rounded to two decimals, as stored on Provider and Service. */
function roundRating(average: number | null): number {
  return average === null ? 0 : Math.round(average * 100) / 100;
}

/**
 * Runs a change to a provider's reviews with their ratings recomputed in the same transaction.
 * The provider row is locked first, so two changes at once don't each recompute the averages
 * without the other's row. (A service's reviews all belong to its provider, so this also
 * serialises the service totals.)
 */
async function withRatingsRefreshed<T>(review: Review, change: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Provider" WHERE id = ${review.providerId} FOR UPDATE`;
    const result = await change(tx);

    const { serviceId } = await tx.booking.findUniqueOrThrow({
      where: { id: review.bookingId },
      select: { serviceId: true },
    });
    // Recompute from the review rows rather than adjusting running totals,
    // so the stored numbers can't drift from the reviews themselves.
    const [byProvider, byService] = await Promise.all([
      tx.review.aggregate({ where: { providerId: review.providerId }, _avg: { rating: true }, _count: true }),
      tx.review.aggregate({ where: { booking: { serviceId } }, _avg: { rating: true }, _count: true }),
    ]);
    await tx.provider.update({
      where: { id: review.providerId },
      data: { rating: roundRating(byProvider._avg.rating), reviewsCount: byProvider._count },
    });
    await tx.service.update({
      where: { id: serviceId },
      data: { rating: roundRating(byService._avg.rating), reviewsCount: byService._count },
    });
    return result;
  });
}

export class PrismaReviewRepository implements ReviewRepository {
  async create(review: Review): Promise<boolean> {
    try {
      await withRatingsRefreshed(review, (tx) =>
        tx.review.create({
          data: {
            id: review.id,
            customerId: review.customerId,
            providerId: review.providerId,
            bookingId: review.bookingId,
            rating: review.rating,
            comment: review.comment ?? null,
          },
        }),
      );
      return true;
    } catch (error) {
      // bookingId is unique: a second review for the same booking (e.g. a double submit).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
      throw error;
    }
  }

  async findByBookingId(bookingId: string): Promise<Review | null> {
    const row = await prisma.review.findUnique({ where: { bookingId } });
    return row ? new Review(row) : null;
  }

  async saveContent(review: Review): Promise<boolean> {
    return withRatingsRefreshed(review, async (tx) => {
      const { count } = await tx.review.updateMany({
        where: { id: review.id },
        data: { rating: review.rating, comment: review.comment ?? null, editedAt: review.editedAt },
      });
      return count === 1;
    });
  }

  async saveReply(review: Review): Promise<boolean> {
    const { count } = await prisma.review.updateMany({
      where: { id: review.id },
      data: { reply: review.reply, repliedAt: review.repliedAt },
    });
    return count === 1;
  }

  async delete(review: Review): Promise<boolean> {
    return withRatingsRefreshed(review, async (tx) => {
      const { count } = await tx.review.deleteMany({ where: { id: review.id } });
      return count === 1;
    });
  }
}
