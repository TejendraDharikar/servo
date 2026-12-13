import { randomUUID } from "node:crypto";
import type { Paginated, RentalAction, RentalDto } from "@servo/contracts";
import type {
  HostRepository,
  ListingRepository,
  RentalRepository,
  StayReviewRepository,
} from "../../ports/rental-repositories.port.js";
import type { RentalFilters, RentalQueryService, RentalView } from "../../ports/rental-query.port.js";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import { RentalRequest } from "../../../domain/entities/rental-request.entity.js";
import { StayReview } from "../../../domain/entities/stay-review.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { presentRental, resolveRentalActor } from "./rental-access.js";

const TAKEN_MESSAGE = "Some of those dates are already taken. Try different dates.";

async function loadView(queries: RentalQueryService, id: string): Promise<RentalView> {
  const view = await queries.getRental(id);
  if (!view) throw new NotFoundError("Stay");
  return view;
}

export interface RequestStayInput {
  userId: string;
  listingId: string;
  startDate: Date;
  endDate: Date;
  message?: string | null;
}

export class RequestStay {
  constructor(
    private readonly listings: ListingRepository,
    private readonly rentals: RentalRepository,
    private readonly queries: RentalQueryService,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute({ userId, listingId, startDate, endDate, message }: RequestStayInput): Promise<RentalDto> {
    const listing = await this.listings.findRequestable(listingId);
    // Taken-down rooms don't exist as far as renters are concerned.
    if (!listing || listing.takenDown) throw new NotFoundError("Room");

    const rental = RentalRequest.request({ id: randomUUID(), listing, renterId: userId, startDate, endDate, message });
    if ((await this.rentals.create(rental)) === "unavailable") throw new ConflictError(TAKEN_MESSAGE);

    const view = await loadView(this.queries, rental.id);
    this.notifications.stayRequested(view);
    return presentRental(view, "renter");
  }
}

export class ListMyRentals {
  constructor(
    private readonly hosts: HostRepository,
    private readonly queries: RentalQueryService,
  ) {}

  /** as "renter": stays the user asked for. as "host": requests for the user's rooms. */
  async execute({
    userId,
    as,
    ...filters
  }: RentalFilters & { userId: string; as: "renter" | "host" }): Promise<Paginated<RentalDto>> {
    if (as === "host") {
      const host = await this.hosts.findByUserId(userId);
      if (!host) return { items: [], total: 0, page: filters.page, limit: filters.limit, totalPages: 1 };
      const page = await this.queries.listForHost(host.id, filters);
      return { ...page, items: page.items.map((r) => presentRental(r, "host")) };
    }
    const page = await this.queries.listForRenter(userId, filters);
    return { ...page, items: page.items.map((r) => presentRental(r, "renter")) };
  }
}

export class GetRental {
  constructor(private readonly queries: RentalQueryService) {}

  async execute({ userId, rentalId }: { userId: string; rentalId: string }): Promise<RentalDto> {
    const view = await loadView(this.queries, rentalId);
    const actor = resolveRentalActor(userId, { renterId: view.renter.id, hostUserId: view.host.userId });
    // Hosts deciding on a request see what other hosts said about the renter.
    const renterReputation = actor === "host" ? await this.queries.getRenterReputation(view.renter.id) : undefined;
    return presentRental(view, actor, { renterReputation });
  }
}

export class ReviewStay {
  constructor(
    private readonly rentals: RentalRepository,
    private readonly reviews: StayReviewRepository,
    private readonly queries: RentalQueryService,
  ) {}

  async execute({
    userId,
    rentalId,
    rating,
    comment,
  }: {
    userId: string;
    rentalId: string;
    rating: number;
    comment?: string | null;
  }): Promise<RentalDto> {
    const current = await loadView(this.queries, rentalId);
    const actor = resolveRentalActor(userId, { renterId: current.renter.id, hostUserId: current.host.userId });
    const rental = await this.rentals.findById(rentalId);
    if (!rental) throw new NotFoundError("Stay");

    const review = StayReview.write({ id: randomUUID(), rental, actor, rating, comment });
    if (!(await this.reviews.create(review))) throw new ConflictError("You've already reviewed this stay.");

    return presentRental(await loadView(this.queries, rentalId), actor);
  }
}

export class PerformRentalAction {
  constructor(
    private readonly rentals: RentalRepository,
    private readonly listings: ListingRepository,
    private readonly queries: RentalQueryService,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute({
    userId,
    rentalId,
    action,
  }: {
    userId: string;
    rentalId: string;
    action: RentalAction;
  }): Promise<RentalDto> {
    const current = await loadView(this.queries, rentalId);
    const actor = resolveRentalActor(userId, { renterId: current.renter.id, hostUserId: current.host.userId });

    const rental = await this.rentals.findById(rentalId);
    if (!rental) throw new NotFoundError("Stay");
    const previousStatus = rental.status;
    rental.perform(action, actor);
    if (action === "accept") {
      const listing = await this.listings.findRequestable(rental.listingId);
      if (listing?.takenDown) {
        throw new ConflictError("This room has been taken down or your hosting is suspended, so you can't accept stays.");
      }
    }

    const result = await this.rentals.saveStatusChange(rental, previousStatus);
    if (result === "stale") {
      throw new ConflictError("This stay was just updated by someone else. Refresh and try again.");
    }
    if (result === "unavailable") {
      throw new ConflictError("You've already accepted another stay for some of these dates.");
    }

    const view = await loadView(this.queries, rentalId);
    this.notifications.stayChanged(view, action, actor);
    return presentRental(view, actor);
  }
}
