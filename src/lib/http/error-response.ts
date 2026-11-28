import { z, ZodError } from "zod";

import { type ErrorCode, isDomainError, isErrorCode } from "@/lib/errors";

export type ErrorBody = {
  readonly error: {
    readonly code: ErrorCode | "VALIDATION_ERROR" | "INTERNAL_ERROR";
    readonly message: string;
    readonly fields?: Readonly<Record<string, string[] | undefined>>;
  };
};

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  FORBIDDEN: 403,
  INVALID_CREDENTIALS: 401,
  IDEMPOTENCY_CONFLICT: 409,
  INVALID_TRANSITION: 409,
  NOT_FOUND: 404,
  TOO_MANY_ATTEMPTS: 429,
  UNAUTHENTICATED: 401,
};

/** The one place that turns a thrown error into an HTTP response. */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    return respond(400, {
      code: "VALIDATION_ERROR",
      message: "Some fields are invalid.",
      fields: z.flattenError(error as ZodError<Record<string, unknown>>)
        .fieldErrors,
    });
  }
  if (isDomainError(error)) {
    const response = respond(STATUS_BY_CODE[error.code], {
      code: error.code,
      message: error.message,
    });
    if (
      isErrorCode(error, "TOO_MANY_ATTEMPTS") &&
      error.retryAfterSeconds !== undefined
    ) {
      response.headers.set("retry-after", String(error.retryAfterSeconds));
    }
    return response;
  }
  // Details of unexpected errors stay in the server log.
  console.error(error);
  return respond(500, {
    code: "INTERNAL_ERROR",
    message: "Something went wrong.",
  });
}

function respond(status: number, error: ErrorBody["error"]): Response {
  return Response.json({ error } satisfies ErrorBody, { status });
}
