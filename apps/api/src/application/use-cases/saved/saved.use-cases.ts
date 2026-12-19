import { MAX_SAVED, type SavedDto, type SavedIdsDto } from "@servo/contracts";
import type { SavedKind, SavedRepository } from "../../ports/saved-repository.port.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

const NOUN: Record<SavedKind, { one: string; many: string }> = {
  providers: { one: "Pro", many: "pros" },
  rooms: { one: "Room", many: "rooms" },
};

export class GetSaved {
  constructor(private readonly saved: SavedRepository) {}

  execute({ userId }: { userId: string }): Promise<SavedDto> {
    return this.saved.list(userId, MAX_SAVED);
  }
}

export class GetSavedIds {
  constructor(private readonly saved: SavedRepository) {}

  execute({ userId }: { userId: string }): Promise<SavedIdsDto> {
    return this.saved.ids(userId);
  }
}

/** Saves a pro or a room (again is fine), and returns everything saved, for the hearts. */
export class Save {
  constructor(private readonly saved: SavedRepository) {}

  async execute({ userId, kind, id }: { userId: string; kind: SavedKind; id: string }): Promise<SavedIdsDto> {
    const before = await this.saved.ids(userId);
    if (before[kind].includes(id)) return before;
    if (!(await this.saved.canSave(kind, id))) throw new NotFoundError(NOUN[kind].one);
    if ((await this.saved.count(userId, kind)) >= MAX_SAVED) {
      throw new ConflictError(`You can save up to ${MAX_SAVED} ${NOUN[kind].many}. Remove some to save more.`);
    }
    await this.saved.save(userId, kind, id);
    return this.saved.ids(userId);
  }
}

/** Removes a pro or a room from the saved ones (if it was there), and returns what's left. */
export class Unsave {
  constructor(private readonly saved: SavedRepository) {}

  async execute({ userId, kind, id }: { userId: string; kind: SavedKind; id: string }): Promise<SavedIdsDto> {
    await this.saved.unsave(userId, kind, id);
    return this.saved.ids(userId);
  }
}
