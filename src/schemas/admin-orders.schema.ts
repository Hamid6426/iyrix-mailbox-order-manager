import { z } from "zod";

import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";
import { type Provider, PROVIDERS } from "@/schemas/order.schema";

export const ADMIN_PAGE_SIZE = 10;
const MAX_PAGE = 100_000;

export type MailboxStatus = "PENDING" | "ACTIVE" | "FAILED";

// An empty value, as sent by an "All" option, means no filter.
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const upperCase = (value: unknown) =>
  typeof value === "string" && value !== "" ? value.toUpperCase() : undefined;

const statusFilter = z.preprocess(
  (value) => (typeof value === "string" ? upperCase(value) : value),
  z.enum(ORDER_STATUSES).optional(),
);
const providerFilter = z.preprocess(
  (value) => (typeof value === "string" ? upperCase(value) : value),
  z.enum(PROVIDERS).optional(),
);
const pageNumber = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
);

/** Strict: invalid values are errors. Used by the API. */
export const orderListQuerySchema = z.object({
  status: statusFilter,
  provider: providerFilter,
  page: pageNumber,
});

/** Lenient: invalid values fall back to the default. Used by pages. */
export const orderListPageQuerySchema = z.object({
  status: statusFilter.catch(undefined),
  provider: providerFilter.catch(undefined),
  page: pageNumber.catch(1),
});

export type OrderListQuery = z.output<typeof orderListQuerySchema>;

export const orderIdSchema = z.uuid();

export type AdminOrderSummary = {
  readonly id: string;
  readonly customerEmail: string;
  readonly domain: string;
  readonly provider: Provider;
  readonly mailboxCount: number;
  readonly status: OrderStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export type AdminOrderList = {
  readonly orders: readonly AdminOrderSummary[];
  readonly page: number;
  readonly pageSize: number;
  /** Orders matching the filters, across all pages. */
  readonly total: number;
  /** At least 1, even when there are no orders. */
  readonly pageCount: number;
};

export type AdminOrderDetail = AdminOrderSummary & {
  readonly mailboxes: readonly {
    readonly id: string;
    readonly address: string;
    readonly status: MailboxStatus;
    readonly error: string | null;
  }[];
  /** Audit log, oldest first. */
  readonly events: readonly {
    readonly id: number;
    readonly fromStatus: OrderStatus | null;
    readonly toStatus: OrderStatus;
    /** Null means the worker made the change. */
    readonly actorEmail: string | null;
    readonly message: string | null;
    readonly createdAt: Date;
  }[];
};

export type OrderStatusCounts = Readonly<Record<OrderStatus, number>>;
