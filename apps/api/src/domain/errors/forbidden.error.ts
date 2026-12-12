import { DomainError } from "./domain-error.base.js";

export class ForbiddenError extends DomainError {
  readonly code = "FORBIDDEN";

  constructor(message = "You do not have permission to perform this action.") {
    super(message);
  }
}
