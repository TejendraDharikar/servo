import { createHmac, timingSafeEqual } from "node:crypto";
import type { CalendarFeedLinks } from "../../application/ports/calendar-feed.port.js";

/** "<userId>.<version>" in base64url, a dot, and its HMAC-SHA256 with a key made from the app's secret. */
export class HmacCalendarFeedLinks implements CalendarFeedLinks {
  private readonly key: Buffer;

  constructor(secret: string) {
    // A key of its own, so these can't be mistaken for unsubscribe links or anything else.
    this.key = createHmac("sha256", secret).update("servo calendar feed v1").digest();
  }

  token(userId: string, version: number): string {
    const payload = Buffer.from(`${userId}.${version}`).toString("base64url");
    return `${payload}.${this.sign(payload)}`;
  }

  read(token: string): { userId: string; version: number } | null {
    const [payload, signature, ...rest] = token.split(".");
    if (!payload || !signature || rest.length > 0) return null;
    const expected = Buffer.from(this.sign(payload));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const [userId, version] = Buffer.from(payload, "base64url").toString().split(".");
    if (!userId || !/^\d+$/.test(version ?? "")) return null;
    return { userId, version: Number(version) };
  }

  private sign(payload: string): string {
    return createHmac("sha256", this.key).update(payload).digest("base64url");
  }
}
