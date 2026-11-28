export type ErrorCode =
  | "FORBIDDEN"
  | "IDEMPOTENCY_CONFLICT"
  | "INVALID_CREDENTIALS"
  | "INVALID_TRANSITION"
  | "NOT_FOUND"
  | "TOO_MANY_ATTEMPTS"
  | "UNAUTHENTICATED";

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

export class TooManyAttemptsError extends DomainError {
  override readonly name = "TooManyAttemptsError";
  readonly code = "TOO_MANY_ATTEMPTS";

  constructor(readonly retryAfterSeconds: number) {
    const minutes = Math.ceil(retryAfterSeconds / 60);
    super(`Too many sign in attempts. Try again in ${minutes} min.`);
  }
}

export class UnauthenticatedError extends DomainError {
  override readonly name = "UnauthenticatedError";
  readonly code = "UNAUTHENTICATED";

  constructor() {
    super("Sign in to continue.");
  }
}

export class NotFoundError extends DomainError {
  override readonly name = "NotFoundError";
  readonly code = "NOT_FOUND";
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
