import type {
  AdminHostDetailDto,
  AdminHostDto,
  AdminHostFilter,
  AdminProviderDetailDto,
  AdminProviderDto,
  AdminProviderFilter,
  AdminRoomDto,
  AdminSummaryDto,
  Paginated,
  ReportQueueFilter,
  ReportedRoomDto,
} from "@servo/contracts";
import type { AdminQueryService, ModerationRepository } from "../../ports/admin.port.js";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

type Page = { page: number; limit: number };
const STALE = "Someone else just changed this. Refresh and try again.";

export class GetAdminSummary {
  constructor(private readonly queries: AdminQueryService) {}

  execute(): Promise<AdminSummaryDto> {
    return this.queries.getSummary();
  }
}

export class ListReportedRooms {
  constructor(private readonly queries: AdminQueryService) {}

  execute({ filter, ...page }: Page & { filter: ReportQueueFilter }): Promise<Paginated<ReportedRoomDto>> {
    return this.queries.listReportedRooms(filter, page);
  }
}

async function roomView(queries: AdminQueryService, listingId: string): Promise<AdminRoomDto> {
  const room = await queries.getRoom(listingId);
  if (!room) throw new NotFoundError("Room");
  return room;
}

async function hostView(queries: AdminQueryService, hostId: string): Promise<AdminHostDetailDto> {
  const host = await queries.getHost(hostId);
  if (!host) throw new NotFoundError("Host");
  return host;
}

export class GetAdminRoom {
  constructor(private readonly queries: AdminQueryService) {}

  execute({ listingId }: { listingId: string }): Promise<AdminRoomDto> {
    return roomView(this.queries, listingId);
  }
}

export type RoomModerationAction = "suspend" | "restore" | "dismiss-reports";

/** Take a room down, bring it back, or dismiss its open reports. */
export class ModerateRoom {
  constructor(
    private readonly moderation: ModerationRepository,
    private readonly queries: AdminQueryService,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute(
    input:
      | { adminId: string; listingId: string; action: "suspend"; reason: string }
      | { adminId: string; listingId: string; action: "restore" | "dismiss-reports"; note: string | null },
  ): Promise<AdminRoomDto> {
    const { adminId, listingId } = input;
    const room = await this.moderation.findRoom(listingId);
    if (!room) throw new NotFoundError("Room");
    if (room.hostUserId === adminId) throw new ConflictError("You can't moderate your own room. Ask another admin.");

    let applied: boolean;
    switch (input.action) {
      case "suspend":
        if (room.suspendedAt) throw new ConflictError("This room is already taken down.");
        applied = await this.moderation.suspendRoom({ listingId, adminId, reason: input.reason });
        break;
      case "restore":
        if (!room.suspendedAt) throw new ConflictError("This room isn't taken down.");
        applied = await this.moderation.restoreRoom({ listingId, adminId, note: input.note });
        break;
      case "dismiss-reports":
        if (room.openReports === 0) throw new ConflictError("This room has no open reports.");
        applied = await this.moderation.dismissReports({ listingId, adminId, note: input.note });
        break;
    }
    if (!applied) throw new ConflictError(STALE);
    const view = await roomView(this.queries, listingId);
    if (input.action === "suspend") {
      this.notifications.roomTakenDown({ hostUserId: room.hostUserId, title: view.room.title, reason: input.reason });
    }
    return view;
  }
}

export class ListHosts {
  constructor(private readonly queries: AdminQueryService) {}

  execute({ filter, query, ...page }: Page & { filter: AdminHostFilter; query?: string }): Promise<Paginated<AdminHostDto>> {
    return this.queries.listHosts(filter, query, page);
  }
}

export class GetAdminHost {
  constructor(private readonly queries: AdminQueryService) {}

  execute({ hostId }: { hostId: string }): Promise<AdminHostDetailDto> {
    return hostView(this.queries, hostId);
  }
}

export type HostModerationAction = "verify" | "unverify" | "suspend" | "restore";

/** Verify or unverify a host, or suspend and restore their hosting. */
export class ModerateHost {
  constructor(
    private readonly moderation: ModerationRepository,
    private readonly queries: AdminQueryService,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute(
    input:
      | { adminId: string; hostId: string; action: "suspend"; reason: string }
      | { adminId: string; hostId: string; action: "verify" | "unverify" | "restore"; note: string | null },
  ): Promise<AdminHostDetailDto> {
    const { adminId, hostId } = input;
    const host = await this.moderation.findHost(hostId);
    if (!host) throw new NotFoundError("Host");
    if (host.userId === adminId) throw new ConflictError("You can't moderate your own hosting. Ask another admin.");

    let applied: boolean;
    switch (input.action) {
      case "verify":
        if (host.isVerified) throw new ConflictError("This host is already verified.");
        if (host.suspendedAt) throw new ConflictError("Restore this host's hosting before verifying them.");
        applied = await this.moderation.setHostVerified({ hostId, adminId, verified: true, note: input.note });
        break;
      case "unverify":
        if (!host.isVerified) throw new ConflictError("This host isn't verified.");
        applied = await this.moderation.setHostVerified({ hostId, adminId, verified: false, note: input.note });
        break;
      case "suspend":
        if (host.suspendedAt) throw new ConflictError("This host's hosting is already suspended.");
        applied = await this.moderation.suspendHost({ hostId, adminId, reason: input.reason });
        break;
      case "restore":
        if (!host.suspendedAt) throw new ConflictError("This host's hosting isn't suspended.");
        applied = await this.moderation.restoreHost({ hostId, adminId, note: input.note });
        break;
    }
    if (!applied) throw new ConflictError(STALE);
    if (input.action === "suspend") {
      this.notifications.hostingSuspended({ hostUserId: host.userId, reason: input.reason });
    }
    return hostView(this.queries, hostId);
  }
}

export class ListAdminProviders {
  constructor(private readonly queries: AdminQueryService) {}

  execute({
    filter,
    query,
    ...page
  }: Page & { filter: AdminProviderFilter; query?: string }): Promise<Paginated<AdminProviderDto>> {
    return this.queries.listProviders(filter, query, page);
  }
}

async function providerView(queries: AdminQueryService, providerId: string): Promise<AdminProviderDetailDto> {
  const provider = await queries.getProvider(providerId);
  if (!provider) throw new NotFoundError("Provider");
  return provider;
}

export class GetAdminProvider {
  constructor(private readonly queries: AdminQueryService) {}

  execute({ providerId }: { providerId: string }): Promise<AdminProviderDetailDto> {
    return providerView(this.queries, providerId);
  }
}

export type ProviderModerationAction = "verify" | "unverify";

/** Give a pro the verified badge once their identity and qualifications are checked, or take it away. */
export class ModerateProvider {
  constructor(
    private readonly moderation: ModerationRepository,
    private readonly queries: AdminQueryService,
  ) {}

  async execute({
    adminId,
    providerId,
    action,
    note,
  }: {
    adminId: string;
    providerId: string;
    action: ProviderModerationAction;
    note: string | null;
  }): Promise<AdminProviderDetailDto> {
    const provider = await this.moderation.findProvider(providerId);
    if (!provider) throw new NotFoundError("Provider");
    if (provider.userId === adminId) throw new ConflictError("You can't verify yourself. Ask another admin.");

    const verified = action === "verify";
    if (verified && provider.isVerified) throw new ConflictError("This pro is already verified.");
    if (!verified && !provider.isVerified) throw new ConflictError("This pro isn't verified.");

    const applied = await this.moderation.setProviderVerified({ providerId, adminId, verified, note });
    if (!applied) throw new ConflictError(STALE);
    return providerView(this.queries, providerId);
  }
}
