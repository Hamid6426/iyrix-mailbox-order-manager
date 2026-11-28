import { and, asc, count, desc, eq } from "drizzle-orm";

import type {
  CustomerOrderDetail,
  CustomerOrderSummary,
} from "../../domain/customer-orders";
import type { OrderStatus } from "../../domain/order-status";
import type { UserRole } from "../../domain/user";
import { mailboxes, orderEvents, orders, users } from "../schema";
import type { Database } from "../types";

// Every query here takes the customer's ID, so none can reach another's order.

const summaryColumns = {
  id: orders.id,
  domain: orders.domain,
  provider: orders.provider,
  mailboxCount: orders.mailboxCount,
  status: orders.status,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
};

function ownedBy(customerId: string) {
  return eq(orders.customerId, customerId);
}

function ownedOrder(customerId: string, orderId: string) {
  return and(eq(orders.id, orderId), ownedBy(customerId));
}

/** Newest first. */
export async function selectCustomerOrderSummaries(
  database: Database,
  customerId: string,
  page: { readonly limit: number; readonly offset: number },
): Promise<CustomerOrderSummary[]> {
  return database
    .select(summaryColumns)
    .from(orders)
    .where(ownedBy(customerId))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(page.limit)
    .offset(page.offset);
}

export async function countCustomerOrders(
  database: Database,
  customerId: string,
): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(orders)
    .where(ownedBy(customerId));
  return row?.total ?? 0;
}

export async function findCustomerOrderSummary(
  database: Database,
  customerId: string,
  orderId: string,
): Promise<CustomerOrderSummary | undefined> {
  const [found] = await database
    .select(summaryColumns)
    .from(orders)
    .where(ownedOrder(customerId, orderId));
  return found;
}

export async function selectCustomerOrderMailboxes(
  database: Database,
  customerId: string,
  orderId: string,
): Promise<CustomerOrderDetail["mailboxes"]> {
  return database
    .select({
      id: mailboxes.id,
      address: mailboxes.address,
      status: mailboxes.status,
      error: mailboxes.error,
    })
    .from(mailboxes)
    .innerJoin(orders, eq(orders.id, mailboxes.orderId))
    .where(ownedOrder(customerId, orderId))
    .orderBy(asc(mailboxes.address));
}

export type CustomerOrderEventRow = {
  readonly id: number;
  readonly fromStatus: OrderStatus | null;
  readonly toStatus: OrderStatus;
  /** Null means the worker made the change. */
  readonly actorRole: UserRole | null;
  readonly message: string | null;
  readonly createdAt: Date;
};

/** Oldest first. */
export async function selectCustomerOrderEvents(
  database: Database,
  customerId: string,
  orderId: string,
): Promise<CustomerOrderEventRow[]> {
  return database
    .select({
      id: orderEvents.id,
      fromStatus: orderEvents.fromStatus,
      toStatus: orderEvents.toStatus,
      actorRole: users.role,
      message: orderEvents.message,
      createdAt: orderEvents.createdAt,
    })
    .from(orderEvents)
    .innerJoin(orders, eq(orders.id, orderEvents.orderId))
    .leftJoin(users, eq(users.id, orderEvents.actorId))
    .where(ownedOrder(customerId, orderId))
    .orderBy(asc(orderEvents.id));
}
