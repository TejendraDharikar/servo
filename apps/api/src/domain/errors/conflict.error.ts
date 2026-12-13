import { DomainError } from "./domain-error.base.js";

export class ConflictError extends DomainError {
  readonly code = "CONFLICT";
}
