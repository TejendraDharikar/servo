import type { BookingDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { resolveBookingActor, withAllowedActions } from "./booking-access.js";

export interface GetBookingInput {
  userId: string;
  bookingId: string;
}

export interface GetBookingUseCase extends UseCase<GetBookingInput, BookingDto> {}

export class GetBooking implements GetBookingUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly bookingQueries: BookingQueryService,
  ) {}

  async execute({ userId, bookingId }: GetBookingInput): Promise<BookingDto> {
    const view = await this.bookingQueries.getById(bookingId);
    if (!view) throw new NotFoundError("Booking");
    const actor = await resolveBookingActor(this.providers, userId, {
      customerId: view.customer.id,
      providerId: view.provider.id,
    });
    return withAllowedActions(view, actor);
  }
}
