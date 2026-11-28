import type { Database } from "@/db/types";
import { type DomainError, forbiddenError, notFoundError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/user";
import {
  countCustomerOrders,
  findCustomerOrderSummary,
  selectCustomerOrderEvents,
  selectCustomerOrderMailboxes,
  selectCustomerOrderSummaries,
} from "@/repositories/customer-order.repository";
import { orderIdSchema } from "@/schemas/admin-orders.schema";
import { CUSTOMER_PAGE_SIZE } from "@/schemas/customer-orders.schema";
import type {
  CustomerOrderDetail,
  CustomerOrderList,
  CustomerOrderListQuery,
} from "@/types/customer-orders.types";

function assertCustomer(user: CurrentUser): void {
  if (user.role !== "CUSTOMER") {
    throw forbiddenError("Only customers can do this.");
  }
}

function orderNotFound(): DomainError {
  return notFoundError("Order not found.");
}

/** An ID that is not a UUID cannot match any order. */
function parseOrderId(orderId: string): string {
  const parsed = orderIdSchema.safeParse(orderId);
  if (!parsed.success) {
    throw orderNotFound();
  }
  return parsed.data;
}

/** One page of the customer's own orders, newest first. */
export async function listCustomerOrders(
  database: Database,
  user: CurrentUser,
  query: CustomerOrderListQuery,
): Promise<CustomerOrderList> {
  assertCustomer(user);

  const [orders, total] = await Promise.all([
    selectCustomerOrderSummaries(database, user.id, {
      limit: CUSTOMER_PAGE_SIZE,
      offset: (query.page - 1) * CUSTOMER_PAGE_SIZE,
    }),
    countCustomerOrders(database, user.id),
  ]);

  return {
    orders,
    page: query.page,
    pageSize: CUSTOMER_PAGE_SIZE,
    total,
    pageCount: Math.max(1, Math.ceil(total / CUSTOMER_PAGE_SIZE)),
  };
}

/** @throws NotFoundError when the customer has no such order. */
export async function getCustomerOrder(
  database: Database,
  user: CurrentUser,
  orderId: string,
): Promise<CustomerOrderDetail> {
  assertCustomer(user);
  const id = parseOrderId(orderId);

  // Someone else's order looks the same as a missing one.
  const order = await findCustomerOrderSummary(database, user.id, id);
  if (!order) {
    throw orderNotFound();
  }
  const [mailboxes, events] = await Promise.all([
    selectCustomerOrderMailboxes(database, user.id, id),
    selectCustomerOrderEvents(database, user.id, id),
  ]);
  return {
    ...order,
    mailboxes,
    events: events.map(({ actorRole, ...event }) => ({
      ...event,
      actor: actorRole ?? "WORKER",
    })),
  };
}
