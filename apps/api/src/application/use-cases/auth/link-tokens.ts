import { createHash, randomBytes } from "node:crypto";

/** A code for an emailed link: 256 random bits, so it can't be guessed, and URL-safe. */
export const newLinkToken = () => randomBytes(32).toString("base64url");

/** What we store for a link's code: never the code itself. */
export const hashLinkToken = (token: string) => createHash("sha256").update(token).digest("hex");
