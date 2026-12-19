import { createHmac, timingSafeEqual } from "node:crypto";
import { EMAIL_TOPICS, type EmailTopic } from "@servo/contracts";
import type { UnsubscribeLinks } from "../../application/ports/email-preferences.port.js";

/** "<userId>.<topic>" in base64url, a dot, and its HMAC-SHA256 with a key made from the app's secret. */
export class HmacUnsubscribeLinks implements UnsubscribeLinks {
  private readonly key: Buffer;

  constructor(secret: string) {
    // A key of its own, so these signatures can't be mistaken for anything else signed with the secret.
    this.key = createHmac("sha256", secret).update("servo unsubscribe links v1").digest();
  }

  token(userId: string, topic: EmailTopic): string {
    const payload = Buffer.from(`${userId}.${topic}`).toString("base64url");
    return `${payload}.${this.sign(payload)}`;
  }

  read(token: string): { userId: string; topic: EmailTopic } | null {
    const [payload, signature, ...rest] = token.split(".");
    if (!payload || !signature || rest.length > 0) return null;
    const expected = Buffer.from(this.sign(payload));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const [userId, topic] = Buffer.from(payload, "base64url").toString().split(".");
    if (!userId || !(EMAIL_TOPICS as readonly string[]).includes(topic)) return null;
    return { userId, topic: topic as EmailTopic };
  }

  private sign(payload: string): string {
    return createHmac("sha256", this.key).update(payload).digest("base64url");
  }
}
