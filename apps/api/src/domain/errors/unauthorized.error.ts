import { DomainError } from "./domain-error.base.js";

export class UnauthorizedError extends DomainError {
  readonly code = "UNAUTHORIZED";

  constructor(message = "Authentication required to access this resource.") {
    super(message);
  }
}
