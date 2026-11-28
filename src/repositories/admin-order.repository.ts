import { and, asc, count, desc, eq } from "drizzle-orm";

import { mailboxes, orderEvents, orders, users } from "@/db/schema";
import type { Database, Transaction } from "@/db/types";
import type { OrderStatus } from "@/lib/order-status";
import type {
  AdminOrderDetail,
  AdminOrderSummary,
} from "@/schemas/admin-orders.schema";
import type { Provider } from "@/schemas/order.schema";

/** A missing value means no filter. */
export type OrderFilter = {
  readonly status?: OrderStatus | undefined;
  readonly provider?: Provider | undefined;
};

const summaryColumns = {
  id: orders.id,
  customerEmail: users.email,
  domain: orders.domain,
  provider: orders.provider,
  mailboxCount: orders.mailboxCount,
  status: orders.status,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
};

function matching({ status, provider }: OrderFilter) {
  return and(
    status ? eq(orders.status, status) : undefined,
    provider ? eq(orders.provider, provider) : undefined,
  );
}

/** Newest first. */
export async function selectOrderSummaries(
  database: Database,
  filter: OrderFilter,
  page: { readonly limit: number; readonly offset: number },
): Promise<AdminOrderSummary[]> {
  return database
    .select(summaryColumns)
    .from(orders)
    .innerJoin(users, eq(users.id, orders.customerId))
    .where(matching(filter))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(page.limit)
    .offset(page.offset);
}

export async function countOrders(
  database: Database,
  filter: OrderFilter,
): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(orders)
    .where(matching(filter));
  return row?.total ?? 0;
}

/** Statuses without orders are left out. */
export async function countOrdersByStatus(
  database: Database,
): Promise<{ status: OrderStatus; total: number }[]> {
  return database
    .select({ status: orders.status, total: count() })
    .from(orders)
    .groupBy(orders.status);
}

export async function findOrderSummary(
  database: Database,
  orderId: string,
): Promise<AdminOrderSummary | undefined> {
  const [found] = await database
    .select(summaryColumns)
    .from(orders)
    .innerJoin(users, eq(users.id, orders.customerId))
    .where(eq(orders.id, orderId));
  return found;
}

export async function selectOrderMailboxes(
  database: Database,
  orderId: string,
): Promise<AdminOrderDetail["mailboxes"]> {
  return database
    .select({
      id: mailboxes.id,
      address: mailboxes.address,
      status: mailboxes.status,
      error: mailboxes.error,
    })
    .from(mailboxes)
    .where(eq(mailboxes.orderId, orderId))
    .orderBy(asc(mailboxes.address));
}

/** Oldest first. */
export async function selectOrderEvents(
  database: Database,
  orderId: string,
): Promise<AdminOrderDetail["events"]> {
  return database
    .select({
      id: orderEvents.id,
      fromStatus: orderEvents.fromStatus,
      toStatus: orderEvents.toStatus,
      actorEmail: users.email,
      message: orderEvents.message,
      createdAt: orderEvents.createdAt,
    })
    .from(orderEvents)
    .leftJoin(users, eq(users.id, orderEvents.actorId))
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.id));
}

/**
 * Returns false when the order is missing or not FAILED. The status condition
 * lets only one of several parallel calls succeed.
 */
export async function moveFailedOrderToPending(
  tx: Transaction,
  orderId: string,
): Promise<boolean> {
  const updated = await tx
    .update(orders)
    .set({ status: "PENDING" })
    .where(and(eq(orders.id, orderId), eq(orders.status, "FAILED")))
    .returning({ id: orders.id });
  return updated.length > 0;
}

export async function findOrderStatus(
  tx: Transaction,
  orderId: string,
): Promise<OrderStatus | undefined> {
  const [found] = await tx
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId));
  return found?.status;
}

/** Keeps the provider's ID, so a worker can tell what already exists there. */
export async function resetFailedMailboxes(
  tx: Transaction,
  orderId: string,
): Promise<void> {
  await tx
    .update(mailboxes)
    .set({ status: "PENDING", error: null })
    .where(and(eq(mailboxes.orderId, orderId), eq(mailboxes.status, "FAILED")));
}
