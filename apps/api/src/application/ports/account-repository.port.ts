/** Changes people make to their own account. */
export interface AccountRepository {
  /** True when the account has a host profile: hosts must keep a phone number. */
  isHost(userId: string): Promise<boolean>;
  updateProfile(userId: string, profile: { name: string; phone: string | null }): Promise<void>;
  /** Saves the new hash and raises the session version. Returns the new version. */
  changePassword(userId: string, passwordHash: string): Promise<number>;
  /** Bookings and stays someone else is relying on: accepted or under way. */
  countCommitments(userId: string): Promise<{ bookings: number; stays: number }>;
  /**
   * In one transaction: cancels pending requests either way, takes services and rooms off
   * Servo, wipes personal details and profiles, and ends every session. Bookings, stays and
   * reviews stay, so the other people keep their history; they show "Deleted user".
   */
  deleteAccount(userId: string): Promise<void>;
}
