import { z } from "zod";

import type { Actor, OrderStatus } from "@/lib/order-status";
import type { MailboxStatus } from "@/schemas/admin-orders.schema";
import type { Provider } from "@/schemas/order.schema";

export const CUSTOMER_PAGE_SIZE = 10;
const MAX_PAGE = 100_000;

/** An invalid or missing page number falls back to the first page. */
export const customerOrderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1),
});

export type CustomerOrderListQuery = z.output<
  typeof customerOrderListQuerySchema
>;

export type CustomerOrderSummary = {
  readonly id: string;
  readonly domain: string;
  readonly provider: Provider;
  readonly mailboxCount: number;
  readonly status: OrderStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export type CustomerOrderList = {
  readonly orders: readonly CustomerOrderSummary[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  /** At least 1, even when there are no orders. */
  readonly pageCount: number;
};

export type CustomerOrderDetail = CustomerOrderSummary & {
  readonly mailboxes: readonly {
    readonly id: string;
    readonly address: string;
    readonly status: MailboxStatus;
    readonly error: string | null;
  }[];
  /** Audit log, oldest first. Says who acted by role, never by email. */
  readonly events: readonly {
    readonly id: number;
    readonly fromStatus: OrderStatus | null;
    readonly toStatus: OrderStatus;
    readonly actor: Actor;
    readonly message: string | null;
    readonly createdAt: Date;
  }[];
};
