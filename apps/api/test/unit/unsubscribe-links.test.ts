import { describe, expect, it } from "vitest";
import { HmacUnsubscribeLinks } from "../../src/infrastructure/email/hmac-unsubscribe-links.js";
import { maskEmail } from "../../src/application/use-cases/account/email-preferences.use-cases.js";

const links = new HmacUnsubscribeLinks("a-secret");
const USER = "0b7c1c1e-1111-4222-8333-944444444444";

describe("HmacUnsubscribeLinks", () => {
  it("reads back the account and kind of email it signed", () => {
    const token = links.token(USER, "messages");
    expect(token).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(links.read(token)).toEqual({ userId: USER, topic: "messages" });
  });

  it("refuses tokens that were changed, made with another secret, or made up", () => {
    const token = links.token(USER, "messages");
    const [, signature] = token.split(".");
    const otherTopic = `${Buffer.from(`${USER}.reminders`).toString("base64url")}.${signature}`;
    expect(links.read(otherTopic)).toBeNull();
    expect(new HmacUnsubscribeLinks("another-secret").read(token)).toBeNull();
    expect(links.read(`${token}x`)).toBeNull();
    expect(links.read("")).toBeNull();
    expect(links.read("abc")).toBeNull();
    expect(links.read(`${token}.extra`)).toBeNull();
  });

  it("only signs kinds of email people can turn off", () => {
    const forged = Buffer.from(`${USER}.passwords`).toString("base64url");
    // Even correctly signed, an unknown kind is refused.
    const signed = new HmacUnsubscribeLinks("a-secret") as unknown as { sign(p: string): string };
    expect(links.read(`${forged}.${signed.sign(forged)}`)).toBeNull();
  });
});

describe("maskEmail", () => {
  it("shows the first letter and the domain", () => {
    expect(maskEmail("tejendra@example.com")).toBe("t•••@example.com");
    expect(maskEmail("not-an-email")).toBe("•••");
  });
});
