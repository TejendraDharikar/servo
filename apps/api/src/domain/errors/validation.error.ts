import { DomainError } from "./domain-error.base.js";

export class ValidationError extends DomainError {
  readonly code = "VALIDATION_ERROR";

  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}
