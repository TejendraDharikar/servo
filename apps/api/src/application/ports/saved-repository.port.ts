import type { SavedDto, SavedIdsDto } from "@servo/contracts";

/** Pros or rooms: the two kinds of thing someone can save. */
export type SavedKind = "providers" | "rooms";

/** Who saved which pros and rooms. */
export interface SavedRepository {
  /** Everything the person saved, including rooms that are hidden for now. */
  ids(userId: string): Promise<SavedIdsDto>;
  /** For the Saved page: newest first, only pros and rooms others can still see. */
  list(userId: string, limit: number): Promise<SavedDto>;
  count(userId: string, kind: SavedKind): Promise<number>;
  /** Whether the pro (not a deleted account) or the room (public) can be saved. */
  canSave(kind: SavedKind, id: string): Promise<boolean>;
  /** Saving twice is the same as saving once. */
  save(userId: string, kind: SavedKind, id: string): Promise<void>;
  unsave(userId: string, kind: SavedKind, id: string): Promise<void>;
}
