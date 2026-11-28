import {
  countOrders,
  countOrdersByStatus,
  findOrderStatus,
  findOrderSummary,
  moveFailedOrderToPending,
  resetFailedMailboxes,
  selectOrderEvents,
  selectOrderMailboxes,
  selectOrderSummaries,
} from "../db/repositories/admin-order-repository";
import { insertOrderEvent } from "../db/repositories/order-repository";
import type { Database } from "../db/types";
import {
  ADMIN_PAGE_SIZE,
  type AdminOrderDetail,
  type AdminOrderList,
  orderIdSchema,
  type OrderListQuery,
  type OrderStatusCounts,
} from "../domain/admin-orders";
import { ForbiddenError, NotFoundError } from "../domain/errors";
import {
  assertTransition,
  InvalidTransitionError,
} from "../domain/order-status";
import type { CurrentUser } from "../domain/user";

function assertAdmin(user: CurrentUser): void {
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("Only admins can do this.");
  }
}

function orderNotFound(): NotFoundError {
  return new NotFoundError("Order not found.");
}

/** An ID that is not a UUID cannot match any order. */
function parseOrderId(orderId: string): string {
  const parsed = orderIdSchema.safeParse(orderId);
  if (!parsed.success) {
    throw orderNotFound();
  }
  return parsed.data;
}

/** One page of all customers' orders, newest first. */
export async function listOrders(
  database: Database,
  user: CurrentUser,
  query: OrderListQuery,
): Promise<AdminOrderList> {
  assertAdmin(user);

  const [orders, total] = await Promise.all([
    selectOrderSummaries(database, query, {
      limit: ADMIN_PAGE_SIZE,
      offset: (query.page - 1) * ADMIN_PAGE_SIZE,
    }),
    countOrders(database, query),
  ]);

  return {
    orders,
    page: query.page,
    pageSize: ADMIN_PAGE_SIZE,
    total,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  };
}

export async function getOrderStatusCounts(
  database: Database,
  user: CurrentUser,
): Promise<OrderStatusCounts> {
  assertAdmin(user);

  const counts = { PENDING: 0, PROVISIONING: 0, ACTIVE: 0, FAILED: 0 };
  for (const { status, total } of await countOrdersByStatus(database)) {
    counts[status] = total;
  }
  return counts;
}

/** @throws NotFoundError when there is no such order. */
export async function getOrderDetail(
  database: Database,
  user: CurrentUser,
  orderId: string,
): Promise<AdminOrderDetail> {
  assertAdmin(user);
  const id = parseOrderId(orderId);

  const order = await findOrderSummary(database, id);
  if (!order) {
    throw orderNotFound();
  }
  const [mailboxes, events] = await Promise.all([
    selectOrderMailboxes(database, id),
    selectOrderEvents(database, id),
  ]);
  return { ...order, mailboxes, events };
}

/**
 * Puts a failed order back in the worker queue. The order, its failed
 * mailboxes and the audit log entry change together.
 *
 * @throws NotFoundError when there is no such order.
 * @throws InvalidTransitionError when the order is not FAILED.
 */
export async function retryOrder(
  database: Database,
  user: CurrentUser,
  orderId: string,
): Promise<void> {
  assertAdmin(user);
  const id = parseOrderId(orderId);
  assertTransition("FAILED", "PENDING", "ADMIN");

  await database.transaction(async (tx) => {
    if (!(await moveFailedOrderToPending(tx, id))) {
      const status = await findOrderStatus(tx, id);
      if (!status) {
        throw orderNotFound();
      }
      throw new InvalidTransitionError(status, "PENDING", "ADMIN");
    }

    await resetFailedMailboxes(tx, id);
    await insertOrderEvent(tx, {
      orderId: id,
      fromStatus: "FAILED",
      toStatus: "PENDING",
      actorId: user.id,
      message: "Retried by admin.",
    });
  });
}
