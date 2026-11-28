import { afterEach, describe, expect, it, vi } from "vitest";

import { ForbiddenError, IdempotencyConflictError } from "../domain/errors";
import { createOrderSchema } from "../domain/order";
import { InvalidTransitionError } from "../domain/order-status";
import { toErrorResponse } from "./error-response";

describe("toErrorResponse", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists invalid fields with status 400", async () => {
    const { error } = createOrderSchema.safeParse({
      domain: "nope",
      provider: "google",
      mailboxCount: 51,
      idempotencyKey: "k",
    });
    const response = toErrorResponse(error);

    expect(response.status).toBe(400);
    const body: unknown = await response.json();
    expect(body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    expect(
      Object.keys((body as { error: { fields: object } }).error.fields),
    ).toEqual(["domain", "mailboxCount"]);
  });

  it.each([
    [new ForbiddenError("No."), 403, "FORBIDDEN"],
    [new IdempotencyConflictError(), 409, "IDEMPOTENCY_CONFLICT"],
    [
      new InvalidTransitionError("ACTIVE", "PENDING", "ADMIN"),
      409,
      "INVALID_TRANSITION",
    ],
  ])("maps %s", async (error, status, code) => {
    const response = toErrorResponse(error);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      error: { code, message: error.message },
    });
  });

  it("hides the details of unexpected errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = toErrorResponse(new Error("password is hunter2"));

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("hunter2");
  });
});
