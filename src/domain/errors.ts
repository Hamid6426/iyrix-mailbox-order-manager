export type ErrorCode =
  | "FORBIDDEN"
  | "IDEMPOTENCY_CONFLICT"
  | "INVALID_CREDENTIALS"
  | "INVALID_TRANSITION";

/** A failure the caller caused. Its message is safe to show to them. */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;
}

export class InvalidCredentialsError extends DomainError {
  override readonly name = "InvalidCredentialsError";
  readonly code = "INVALID_CREDENTIALS";

  constructor() {
    super("Wrong email or password.");
  }
}

export class ForbiddenError extends DomainError {
  override readonly name = "ForbiddenError";
  readonly code = "FORBIDDEN";
}

export class IdempotencyConflictError extends DomainError {
  override readonly name = "IdempotencyConflictError";
  readonly code = "IDEMPOTENCY_CONFLICT";

  constructor() {
    super("This idempotency key was already used for a different order.");
  }
}
