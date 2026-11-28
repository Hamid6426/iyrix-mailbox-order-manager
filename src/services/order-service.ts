import {
  findOrderByIdempotencyKey,
  insertMailboxes,
  insertOrderEvent,
  insertOrderIfNew,
  type Order,
} from "../db/repositories/order-repository";
import type { Database } from "../db/types";
import { ForbiddenError, IdempotencyConflictError } from "../domain/errors";
import { createOrderSchema, mailboxAddresses } from "../domain/order";
import type { CurrentUser } from "../domain/user";

export type CreateOrderResult = {
  readonly order: Order;
  /** False when the request repeated an earlier one. */
  readonly created: boolean;
};

/**
 * Creates an order, its mailboxes and the first audit log entry together.
 * Sending the same idempotency key again returns the existing order.
 *
 * @throws ZodError when the input is invalid.
 */
export async function createOrder(
  database: Database,
  user: CurrentUser,
  rawInput: unknown,
): Promise<CreateOrderResult> {
  if (user.role !== "CUSTOMER") {
    throw new ForbiddenError("Only customers can create orders.");
  }
  const input = createOrderSchema.parse(rawInput);

  return database.transaction(async (tx) => {
    // The unique constraint decides the winner, so parallel requests are safe.
    const order = await insertOrderIfNew(tx, {
      ...input,
      customerId: user.id,
    });

    if (!order) {
      const existing = await findOrderByIdempotencyKey(
        tx,
        user.id,
        input.idempotencyKey,
      );
      if (!existing) {
        throw new Error("Order conflicted on insert but was not found.");
      }
      if (
        existing.domain !== input.domain ||
        existing.provider !== input.provider ||
        existing.mailboxCount !== input.mailboxCount
      ) {
        throw new IdempotencyConflictError();
      }
      return { order: existing, created: false };
    }

    await insertMailboxes(
      tx,
      order.id,
      mailboxAddresses(order.domain, order.mailboxCount),
    );
    await insertOrderEvent(tx, {
      orderId: order.id,
      fromStatus: null,
      toStatus: order.status,
      actorId: user.id,
      message: "Order created.",
    });
    return { order, created: true };
  });
}
