import { describe, expect, it } from "vitest";
import { MESSAGES_OPEN_DAYS_AFTER, threadClosedReason } from "../../src/domain/messaging/thread-rules.js";

const NOW = new Date("2026-12-19T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);
const state = (kind: "booking" | "stay", status: string, finishedAt: Date | null = null, otherDeleted = false) =>
  threadClosedReason({ kind, status, finishedAt, otherDeleted, now: NOW });

describe("when people can message", () => {
  it("is open while a booking or stay is live", () => {
    for (const status of ["PENDING", "ACCEPTED", "IN_PROGRESS"]) expect(state("booking", status)).toBeNull();
    for (const status of ["PENDING", "ACCEPTED", "ACTIVE"]) expect(state("stay", status)).toBeNull();
  });

  it(`stays open ${MESSAGES_OPEN_DAYS_AFTER} days after it finishes`, () => {
    expect(state("booking", "COMPLETED", daysAgo(MESSAGES_OPEN_DAYS_AFTER - 1))).toBeNull();
    expect(state("stay", "ENDED", daysAgo(MESSAGES_OPEN_DAYS_AFTER))).toBeNull();
    expect(state("booking", "COMPLETED", daysAgo(MESSAGES_OPEN_DAYS_AFTER + 1))).toBe(
      "Messages close 14 days after a booking is completed.",
    );
    expect(state("stay", "ENDED", daysAgo(30))).toBe("Messages close 14 days after a stay ends.");
  });

  it("closes when it was declined or cancelled, or the other person left", () => {
    expect(state("booking", "REJECTED")).toBe("This booking was declined, so messages are closed.");
    expect(state("stay", "DECLINED")).toBe("This stay was declined, so messages are closed.");
    expect(state("stay", "CANCELLED")).toBe("This stay was cancelled, so messages are closed.");
    expect(state("booking", "ACCEPTED", null, true)).toContain("deleted their account");
  });
});
