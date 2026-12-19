import { randomUUID } from "node:crypto";
import type { CreateListingRequest, HostListingDto, HostProfileDto, UpdateListingRequest } from "@servo/contracts";
import type { HostRepository, ListingRepository } from "../../ports/rental-repositories.port.js";
import type { RentalQueryService } from "../../ports/rental-query.port.js";
import { RoomListing } from "../../../domain/entities/room-listing.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { requireActiveHost, requireHost } from "./rental-access.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import { requireConfirmedEmail } from "../auth/email-verification.use-cases.js";

/** Listing fields after validation: dates parsed, optional fields normalised. */
export type ListingInput = Omit<CreateListingRequest, "availableFrom" | "deposit" | "houseRules" | "photos" | "furnished"> & {
  availableFrom: Date;
  deposit: number | null;
  furnished: boolean;
  houseRules: string | null;
  photos: string[];
};

export type ListingChangesInput = Partial<ListingInput> &
  Pick<UpdateListingRequest, "isActive"> & {
    /** From older clients' single `photoUrl`: replaces the cover, unless `photos` is given. */
    cover?: string | null;
  };

export class GetMyHostProfile {
  constructor(private readonly queries: RentalQueryService) {}

  /** Null when the user hasn't become a host yet. */
  execute({ userId }: { userId: string }): Promise<HostProfileDto | null> {
    return this.queries.getHostProfile(userId);
  }
}

export class UpsertMyHostProfile {
  constructor(
    private readonly hosts: HostRepository,
    private readonly queries: RentalQueryService,
  ) {}

  async execute({ userId, about, phone }: { userId: string; about: string; phone: string }): Promise<HostProfileDto> {
    await this.hosts.upsert(userId, { about, phone });
    const profile = await this.queries.getHostProfile(userId);
    if (!profile) throw new NotFoundError("Host profile");
    return profile;
  }
}

export class ListMyListings {
  constructor(
    private readonly hosts: HostRepository,
    private readonly queries: RentalQueryService,
  ) {}

  async execute({ userId }: { userId: string }): Promise<HostListingDto[]> {
    const host = await this.hosts.findByUserId(userId);
    return host ? this.queries.listHostListings(host.id) : [];
  }
}

/** Loads a listing for its owner; other hosts get "not found". */
async function ownListing(
  hosts: HostRepository,
  listings: ListingRepository,
  userId: string,
  listingId: string,
  { activeHost = false } = {},
) {
  const host = await (activeHost ? requireActiveHost : requireHost)(hosts, userId);
  const listing = await listings.findById(listingId);
  if (!listing || !listing.isOwnedBy(host.id)) throw new NotFoundError("Listing");
  return listing;
}

async function hostListingView(queries: RentalQueryService, id: string): Promise<HostListingDto> {
  const view = await queries.getHostListing(id);
  if (!view) throw new NotFoundError("Listing");
  return view;
}

export class GetMyListing {
  constructor(
    private readonly hosts: HostRepository,
    private readonly listings: ListingRepository,
    private readonly queries: RentalQueryService,
  ) {}

  async execute({ userId, listingId }: { userId: string; listingId: string }): Promise<HostListingDto> {
    const listing = await ownListing(this.hosts, this.listings, userId, listingId);
    return hostListingView(this.queries, listing.id);
  }
}

export class CreateListing {
  constructor(
    private readonly hosts: HostRepository,
    private readonly listings: ListingRepository,
    private readonly queries: RentalQueryService,
    private readonly users: UserRepository,
  ) {}

  async execute({ userId, ...input }: ListingInput & { userId: string }): Promise<HostListingDto> {
    const host = await requireActiveHost(this.hosts, userId);
    await requireConfirmedEmail(this.users, userId, "list rooms");
    const listing = new RoomListing({ ...input, id: randomUUID(), hostId: host.id, isActive: true });
    await this.listings.create(listing);
    return hostListingView(this.queries, listing.id);
  }
}

export class UpdateListing {
  constructor(
    private readonly hosts: HostRepository,
    private readonly listings: ListingRepository,
    private readonly queries: RentalQueryService,
  ) {}

  async execute({
    userId,
    listingId,
    changes,
  }: {
    userId: string;
    listingId: string;
    changes: ListingChangesInput;
  }): Promise<HostListingDto> {
    const listing = await ownListing(this.hosts, this.listings, userId, listingId, { activeHost: true });
    const { cover, ...rest } = changes;
    listing.update(rest);
    if (cover !== undefined && rest.photos === undefined) listing.replaceCover(cover);
    await this.listings.save(listing);
    return hostListingView(this.queries, listing.id);
  }
}

export class DeleteListing {
  constructor(
    private readonly hosts: HostRepository,
    private readonly listings: ListingRepository,
  ) {}

  async execute({ userId, listingId }: { userId: string; listingId: string }): Promise<void> {
    const listing = await ownListing(this.hosts, this.listings, userId, listingId);
    // Stays keep a reference to the room (and its history matters), so it can only be hidden.
    if (await this.listings.hasRentals(listing.id)) {
      throw new ConflictError("This room has requests and can't be deleted. Hide it instead.");
    }
    await this.listings.delete(listing.id);
  }
}
