import type { BookingDto, Paginated } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingFilters, BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { UserRole } from "../../../domain/enums/user-role.enum.js";
import { requireProviderForUser } from "../providers/require-provider.js";
import { withAllowedActions } from "./booking-access.js";

export type ListMyBookingsInput = BookingFilters & { userId: string; role: UserRole };

export interface ListMyBookingsUseCase extends UseCase<ListMyBookingsInput, Paginated<BookingDto>> {}

/** Customers see the bookings they made; providers see the bookings made with them. */
export class ListMyBookings implements ListMyBookingsUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly bookingQueries: BookingQueryService,
  ) {}

  async execute({ userId, role, ...filters }: ListMyBookingsInput): Promise<Paginated<BookingDto>> {
    if (role === UserRole.PROVIDER) {
      const provider = await requireProviderForUser(this.providers, userId);
      const page = await this.bookingQueries.listForProvider(provider.id, filters);
      return { ...page, items: page.items.map((b) => withAllowedActions(b, "provider")) };
    }

    const page = await this.bookingQueries.listForCustomer(userId, filters);
    return { ...page, items: page.items.map((b) => withAllowedActions(b, "customer")) };
  }
}
