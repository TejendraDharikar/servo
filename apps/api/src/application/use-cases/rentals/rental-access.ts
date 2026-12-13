import type { RentalDto } from "@servo/contracts";
import type { HostProfileRecord, HostRepository } from "../../ports/rental-repositories.port.js";
import type { RentalView } from "../../ports/rental-query.port.js";
import { RentalRequest, reviewDeadline, type RentalActor } from "../../../domain/entities/rental-request.entity.js";
import { REVIEW_AUTHOR } from "../../../domain/entities/stay-review.entity.js";
import { CONTACT_SHARED_STATUSES } from "../../../domain/enums/rental.enum.js";
import { ForbiddenError } from "../../../domain/errors/forbidden.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

/** Hosting needs a host profile first (any account can create one). */
export async function requireHost(hosts: HostRepository, userId: string): Promise<HostProfileRecord> {
  const host = await hosts.findByUserId(userId);
  if (!host) throw new ForbiddenError("Set up your host profile before listing rooms.");
  return host;
}

/** Like requireHost, for changes a suspended host can't make (listing rooms, accepting stays). */
export async function requireActiveHost(hosts: HostRepository, userId: string): Promise<HostProfileRecord> {
  const host = await requireHost(hosts, userId);
  if (host.suspendedAt) throw new ForbiddenError(HOSTING_SUSPENDED);
  return host;
}

export const HOSTING_SUSPENDED = "Your hosting is suspended, so you can't list rooms or accept stays. Contact support.";

/**
 * Works out which side of a stay the user is on. Anyone else gets "not found" rather
 * than "forbidden", so stay ids can't be probed.
 */
export function resolveRentalActor(
  userId: string,
  rental: { renterId: string; hostUserId: string },
): RentalActor {
  if (rental.renterId === userId) return "renter";
  if (rental.hostUserId === userId) return "host";
  throw new NotFoundError("Stay");
}

/**
 * Trims a stay for one viewer. Until the host accepts, the renter sees only the area, and
 * neither side sees the other's phone number. Each side sees its own review, and the other
 * side's only once it is published (both reviewed, or the window closed).
 */
export function presentRental(
  view: RentalView,
  actor: RentalActor,
  extras: { renterReputation?: RentalDto["renterReputation"]; now?: Date } = {},
): RentalDto {
  const now = extras.now ?? new Date();
  const shared = CONTACT_SHARED_STATUSES.includes(view.status);
  const { reviews, ...rest } = view;
  const mine = reviews[REVIEW_AUTHOR[actor]];
  const theirs = reviews[REVIEW_AUTHOR[actor === "host" ? "renter" : "host"]];
  const endedAt = view.endedAt ? new Date(view.endedAt) : null;
  return {
    ...rest,
    address: actor === "host" || shared ? view.address : null,
    host: { id: view.host.id, name: view.host.name, phone: shared ? view.host.phone : null },
    renter: { ...view.renter, phone: shared ? view.renter.phone : null },
    viewerRole: actor,
    allowedActions: RentalRequest.allowedActions(view.status, actor),
    reviewDeadline: endedAt ? reviewDeadline(endedAt).toISOString() : null,
    canReview: mine === null && RentalRequest.canBeReviewed(view.status, endedAt, now),
    myReview: mine,
    theirReview: theirs && new Date(theirs.publishedAt) <= now ? theirs : null,
    ...(actor === "host" && extras.renterReputation ? { renterReputation: extras.renterReputation } : {}),
  };
}
