export type ErrorCode =
  | "FORBIDDEN"
  | "IDEMPOTENCY_CONFLICT"
  | "INVALID_CREDENTIALS"
  | "INVALID_TRANSITION"
  | "NOT_FOUND"
  | "TOO_MANY_ATTEMPTS"
  | "UNAUTHENTICATED";

/** A failure the caller caused. Its message is safe to show to them. */
export type DomainError = Error & {
  readonly code: ErrorCode;
  readonly retryAfterSeconds?: number;
};

export function createDomainError(
  code: ErrorCode,
  name: string,
  message: string,
  extra?: { readonly retryAfterSeconds?: number },
): DomainError {
  const error = Object.assign(new Error(message), {
    name,
    code,
    ...(extra ?? {}),
  });
  return error;
}

const DOMAIN_ERROR_CODES = new Set<string>([
  "FORBIDDEN",
  "IDEMPOTENCY_CONFLICT",
  "INVALID_CREDENTIALS",
  "INVALID_TRANSITION",
  "NOT_FOUND",
  "TOO_MANY_ATTEMPTS",
  "UNAUTHENTICATED",
]);

export function isDomainError(error: unknown): error is DomainError {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    DOMAIN_ERROR_CODES.has((error as { code: string }).code)
  );
}

export function isErrorCode<C extends ErrorCode>(
  error: unknown,
  code: C,
): error is DomainError & { readonly code: C } {
  return isDomainError(error) && error.code === code;
}

export function invalidCredentialsError(): DomainError {
  return createDomainError(
    "INVALID_CREDENTIALS",
    "InvalidCredentialsError",
    "Wrong email or password.",
  );
}

export function tooManyAttemptsError(retryAfterSeconds: number): DomainError {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return createDomainError(
    "TOO_MANY_ATTEMPTS",
    "TooManyAttemptsError",
    `Too many sign in attempts. Try again in ${minutes} min.`,
    { retryAfterSeconds },
  );
}

export function unauthenticatedError(): DomainError {
  return createDomainError(
    "UNAUTHENTICATED",
    "UnauthenticatedError",
    "Sign in to continue.",
  );
}

export function notFoundError(message: string): DomainError {
  return createDomainError("NOT_FOUND", "NotFoundError", message);
}

export function forbiddenError(message: string): DomainError {
  return createDomainError("FORBIDDEN", "ForbiddenError", message);
}

export function idempotencyConflictError(): DomainError {
  return createDomainError(
    "IDEMPOTENCY_CONFLICT",
    "IdempotencyConflictError",
    "This idempotency key was already used for a different order.",
  );
}
