export const StayType = {
  MONTHLY: "MONTHLY",
  NIGHTLY: "NIGHTLY",
} as const;
export type StayType = (typeof StayType)[keyof typeof StayType];

export const RoomType = {
  PRIVATE_ROOM: "PRIVATE_ROOM",
  SHARED_ROOM: "SHARED_ROOM",
  ENTIRE_PLACE: "ENTIRE_PLACE",
} as const;
export type RoomType = (typeof RoomType)[keyof typeof RoomType];

export const RentalStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  DECLINED: "DECLINED",
  ACTIVE: "ACTIVE",
  ENDED: "ENDED",
  CANCELLED: "CANCELLED",
} as const;
export type RentalStatus = (typeof RentalStatus)[keyof typeof RentalStatus];

/** Statuses in which the room is promised to the renter for their dates. */
export const ROOM_HELD_STATUSES: readonly RentalStatus[] = [RentalStatus.ACCEPTED, RentalStatus.ACTIVE];

/** Once accepted, both sides see each other's contact details (and the renter sees the address). */
export const CONTACT_SHARED_STATUSES: readonly RentalStatus[] = [
  RentalStatus.ACCEPTED,
  RentalStatus.ACTIVE,
  RentalStatus.ENDED,
];
