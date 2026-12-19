import { prisma } from "@servo/database";
import type { SavedDto, SavedIdsDto } from "@servo/contracts";
import type { SavedKind, SavedRepository } from "../../application/ports/saved-repository.port.js";
import { providerSummaryInclude, toProviderSummaryDto } from "./prisma-catalog-query.service.js";
import { listingInclude, publicListingWhere, ratingsFor, toListingDto } from "./prisma-rental-query.service.js";

/** Pros whose account still exists (a deleted account's pro profile is emptied, not removed). */
const liveProvider = { user: { deletedAt: null } };

export class PrismaSavedRepository implements SavedRepository {
  async ids(userId: string): Promise<SavedIdsDto> {
    const [providers, rooms] = await Promise.all([
      prisma.savedProvider.findMany({ where: { userId }, select: { providerId: true }, orderBy: { createdAt: "desc" } }),
      prisma.savedRoom.findMany({ where: { userId }, select: { listingId: true }, orderBy: { createdAt: "desc" } }),
    ]);
    return { providers: providers.map((s) => s.providerId), rooms: rooms.map((s) => s.listingId) };
  }

  async list(userId: string, limit: number): Promise<SavedDto> {
    const [providers, rooms] = await Promise.all([
      prisma.savedProvider.findMany({
        where: { userId, provider: liveProvider },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { provider: { include: providerSummaryInclude } },
      }),
      prisma.savedRoom.findMany({
        where: { userId, listing: publicListingWhere },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { listing: { include: listingInclude } },
      }),
    ]);
    const listings = rooms.map((s) => s.listing);
    const ratings = await ratingsFor(listings);
    return {
      providers: providers.map((s) => toProviderSummaryDto(s.provider)),
      rooms: listings.map((listing) => toListingDto(listing, ratings)),
    };
  }

  count(userId: string, kind: SavedKind): Promise<number> {
    return kind === "providers" ? prisma.savedProvider.count({ where: { userId } }) : prisma.savedRoom.count({ where: { userId } });
  }

  async canSave(kind: SavedKind, id: string): Promise<boolean> {
    const found =
      kind === "providers"
        ? await prisma.provider.count({ where: { id, ...liveProvider } })
        : await prisma.roomListing.count({ where: { id, ...publicListingWhere } });
    return found > 0;
  }

  async save(userId: string, kind: SavedKind, id: string): Promise<void> {
    // skipDuplicates: two quick taps both save without an error.
    if (kind === "providers") await prisma.savedProvider.createMany({ data: { userId, providerId: id }, skipDuplicates: true });
    else await prisma.savedRoom.createMany({ data: { userId, listingId: id }, skipDuplicates: true });
  }

  async unsave(userId: string, kind: SavedKind, id: string): Promise<void> {
    if (kind === "providers") await prisma.savedProvider.deleteMany({ where: { userId, providerId: id } });
    else await prisma.savedRoom.deleteMany({ where: { userId, listingId: id } });
  }
}
