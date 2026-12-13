import { describe, expect, it } from "vitest";
import { ListingReport } from "../../src/domain/entities/listing-report.entity.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";

const listing = { id: "l1", hostUserId: "host" };
const file = (reason: Parameters<typeof ListingReport.file>[0]["reason"], details?: string | null, reporterId = "u1") =>
  ListingReport.file({ id: "rep1", listing, reporterId, reason, details });

describe("ListingReport.file", () => {
  it("trims details and keeps them optional for listed reasons", () => {
    expect(file("SCAM", "  Asked for a deposit by wire before any viewing  ").toJSON()).toMatchObject({
      listingId: "l1",
      reporterId: "u1",
      reason: "SCAM",
      details: "Asked for a deposit by wire before any viewing",
    });
    expect(file("MISLEADING", "   ").toJSON().details).toBeNull();
  });

  it("needs details when the reason is 'other'", () => {
    expect(() => file("OTHER")).toThrow("Tell us what's wrong");
    expect(() => file("OTHER", "too short")).toThrow(ValidationError);
    expect(() => file("OTHER", "The photos are of a different flat.")).not.toThrow();
  });

  it("stops hosts reporting their own room", () => {
    expect(() => file("SCAM", null, "host")).toThrow(ForbiddenError);
  });
});
