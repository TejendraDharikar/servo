import { DomainError } from "./domain-error.base.js";

export class NotFoundError extends DomainError {
  readonly code = "NOT_FOUND";

  constructor(entity: string, identifier?: string | number) {
    super(
      identifier !== undefined
        ? `${entity} with identifier '${identifier}' was not found.`
        : `${entity} was not found.`,
    );
  }

  /** One with exactly this message, where "<thing> was not found." would read badly. */
  static saying(message: string): NotFoundError {
    const error = new NotFoundError("");
    error.message = message;
    return error;
  }
}
