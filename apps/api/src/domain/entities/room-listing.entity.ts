import { RoomType, StayType } from "../enums/rental.enum.js";
import { ValidationError } from "../errors/validation.error.js";

/** Longest stay a listing may require, and the longest a renter may ask for. */
export const MAX_STAY: Record<StayType, number> = {
  [StayType.MONTHLY]: 24,
  [StayType.NIGHTLY]: 90,
};

export const STAY_UNIT: Record<StayType, { one: string; many: string }> = {
  [StayType.MONTHLY]: { one: "month", many: "months" },
  [StayType.NIGHTLY]: { one: "night", many: "nights" },
};

export function stayUnits(stayType: StayType, count: number): string {
  const unit = STAY_UNIT[stayType];
  return `${count} ${count === 1 ? unit.one : unit.many}`;
}

/** Most photos a room can have (MAX_ROOM_PHOTOS in the contracts). */
export const MAX_ROOM_PHOTOS = 8;

export interface RoomListingProps {
  id: string;
  hostId: string;
  title: string;
  description: string;
  area: string;
  address: string;
  roomType: RoomType;
  stayType: StayType;
  price: number;
  deposit: number | null;
  availableFrom: Date;
  minStay: number;
  furnished: boolean;
  houseRules: string | null;
  /** Photo addresses in the host's order; the first is the cover. */
  photos: string[];
  isActive: boolean;
}

export type RoomListingChanges = Partial<Omit<RoomListingProps, "id" | "hostId">>;

/** A room offered by a host. Field formats are checked at the API edge; this holds the rules between fields. */
export class RoomListing {
  private props: RoomListingProps;

  constructor(props: RoomListingProps) {
    this.props = { ...props, photos: [...props.photos] };
    this.validate();
  }

  get id(): string {
    return this.props.id;
  }
  get hostId(): string {
    return this.props.hostId;
  }
  get stayType(): StayType {
    return this.props.stayType;
  }
  get price(): number {
    return this.props.price;
  }
  get minStay(): number {
    return this.props.minStay;
  }
  get availableFrom(): Date {
    return this.props.availableFrom;
  }
  get isActive(): boolean {
    return this.props.isActive;
  }

  isOwnedBy(hostId: string): boolean {
    return this.props.hostId === hostId;
  }

  update(changes: RoomListingChanges): void {
    const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    const next = { ...this.props, ...defined };
    new RoomListing(next); // validates without touching this instance on failure
    this.props = next;
  }

  /**
   * Puts `url` in place of the cover (the first photo), keeping the rest; null removes the
   * cover. For older clients that only know one photo per room.
   */
  replaceCover(url: string | null): void {
    const rest = this.props.photos.slice(1).filter((photo) => photo !== url);
    this.update({ photos: url ? [url, ...rest] : rest });
  }

  private validate(): void {
    const { price, deposit, minStay, stayType, roomType } = this.props;
    if (!Object.values(StayType).includes(stayType)) throw new ValidationError("Choose monthly or nightly.");
    if (!Object.values(RoomType).includes(roomType)) throw new ValidationError("Choose a room type.");
    if (!Number.isFinite(price) || price <= 0) throw new ValidationError("Price must be more than zero.");
    if (deposit !== null && (!Number.isFinite(deposit) || deposit < 0)) {
      throw new ValidationError("Deposit cannot be negative.");
    }
    const max = MAX_STAY[stayType];
    if (!Number.isInteger(minStay) || minStay < 1 || minStay > max) {
      throw new ValidationError(`Minimum stay must be between 1 and ${stayUnits(stayType, max)}.`);
    }
    if (Number.isNaN(this.props.availableFrom.getTime())) throw new ValidationError("Enter a valid date.");
    const { photos } = this.props;
    if (photos.length > MAX_ROOM_PHOTOS) throw new ValidationError(`A room can have up to ${MAX_ROOM_PHOTOS} photos.`);
    if (new Set(photos).size !== photos.length) throw new ValidationError("Each photo can only be added once.");
  }

  toJSON(): RoomListingProps {
    return { ...this.props, photos: [...this.props.photos] };
  }
}
