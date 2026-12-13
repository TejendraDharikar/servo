import { prisma, Prisma } from "@servo/database";
import type { ReviewRepository } from "../../application/ports/review-repository.port.js";
import type { Review } from "../../domain/entities/review.entity.js";

/** Average rounded to two decimals, as stored on Provider and Service. */
function roundRating(average: number | null): number {
  return average === null ? 0 : Math.round(average * 100) / 100;
}

export class PrismaReviewRepository implements ReviewRepository {
  async create(review: Review): Promise<boolean> {
    try {
      await prisma.$transaction(async (tx) => {
        // Lock the provider row so two reviews saved at once don't each recompute
        // the averages without the other's row. (A service's reviews all belong to
        // its provider, so this also serialises the service totals.)
        await tx.$queryRaw`SELECT id FROM "Provider" WHERE id = ${review.providerId} FOR UPDATE`;

        const booking = await tx.booking.findUniqueOrThrow({
          where: { id: review.bookingId },
          select: { serviceId: true },
        });

        await tx.review.create({
          data: {
            id: review.id,
            customerId: review.customerId,
            providerId: review.providerId,
            bookingId: review.bookingId,
            rating: review.rating,
            comment: review.comment ?? null,
          },
        });

        // Recompute from the review rows rather than adjusting running totals,
        // so the stored numbers can't drift from the reviews themselves.
        const [byProvider, byService] = await Promise.all([
          tx.review.aggregate({
            where: { providerId: review.providerId },
            _avg: { rating: true },
            _count: true,
          }),
          tx.review.aggregate({
            where: { booking: { serviceId: booking.serviceId } },
            _avg: { rating: true },
            _count: true,
          }),
        ]);

        await tx.provider.update({
          where: { id: review.providerId },
          data: { rating: roundRating(byProvider._avg.rating), reviewsCount: byProvider._count },
        });
        await tx.service.update({
          where: { id: booking.serviceId },
          data: { rating: roundRating(byService._avg.rating), reviewsCount: byService._count },
        });
      });
      return true;
    } catch (error) {
      // bookingId is unique: a second review for the same booking (e.g. a double submit).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
      throw error;
    }
  }
}
