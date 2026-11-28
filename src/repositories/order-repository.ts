import { and, eq } from "drizzle-orm";

import { mailboxes, orderEvents, orders } from "@/db/schema";
import type { Transaction } from "@/db/types";

export type Order = typeof orders.$inferSelect;

type NewOrder = Pick<
  typeof orders.$inferInsert,
  "customerId" | "domain" | "provider" | "mailboxCount" | "idempotencyKey"
>;

/** Returns undefined when this customer already used the idempotency key. */
export async function insertOrderIfNew(
  tx: Transaction,
  order: NewOrder,
): Promise<Order | undefined> {
  const [created] = await tx
    .insert(orders)
    .values(order)
    .onConflictDoNothing({
      target: [orders.customerId, orders.idempotencyKey],
    })
    .returning();
  return created;
}

export async function findOrderByIdempotencyKey(
  tx: Transaction,
  customerId: string,
  idempotencyKey: string,
): Promise<Order | undefined> {
  const [found] = await tx
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.customerId, customerId),
        eq(orders.idempotencyKey, idempotencyKey),
      ),
    );
  return found;
}

export async function insertMailboxes(
  tx: Transaction,
  orderId: string,
  addresses: readonly string[],
): Promise<void> {
  await tx
    .insert(mailboxes)
    .values(addresses.map((address) => ({ orderId, address })));
}

export async function insertOrderEvent(
  tx: Transaction,
  event: typeof orderEvents.$inferInsert,
): Promise<void> {
  await tx.insert(orderEvents).values(event);
}
