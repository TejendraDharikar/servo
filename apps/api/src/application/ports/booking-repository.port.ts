import type { Booking } from "../../domain/entities/booking.entity.js";
import type { BookingStatus } from "../../domain/enums/booking-status.enum.js";

export interface BookingRepository {
  findById(id: string): Promise<Booking | null>;
  create(booking: Booking): Promise<Booking>;
  /**
   * Saves a status change only if the stored status is still `expectedStatus`
   * (so two simultaneous actions can't both win). Returns false if it had changed.
   * Moving to COMPLETED also counts a completed job for the provider.
   */
  saveStatusChange(booking: Booking, expectedStatus: BookingStatus): Promise<boolean>;
}
