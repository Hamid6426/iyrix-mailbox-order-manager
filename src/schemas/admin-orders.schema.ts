import { z } from "zod";

import { ORDER_STATUSES } from "@/lib/order-status";
import { paginationMetaSchema } from "@/schemas/api.schema";
import {
  mailboxStatusSchema,
  PROVIDERS,
  providerSchema,
} from "@/schemas/order.schema";

export const ADMIN_PAGE_SIZE = 10;
const MAX_PAGE = 100_000;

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

export const orderIdSchema = z.uuid();

export const adminOrderSummarySchema = z.object({
  id: z.string(),
  customerEmail: z.string(),
  domain: z.string(),
  provider: providerSchema,
  mailboxCount: z.number().int(),
  status: z.enum(ORDER_STATUSES),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const adminOrderListSchema = paginationMetaSchema.extend({
  orders: z.array(adminOrderSummarySchema),
});

export const adminOrderDetailSchema = adminOrderSummarySchema.extend({
  mailboxes: z.array(
    z.object({
      id: z.string(),
      address: z.string(),
      status: mailboxStatusSchema,
      error: z.string().nullable(),
    }),
  ),
  /** Audit log, oldest first. */
  events: z.array(
    z.object({
      id: z.number().int(),
      fromStatus: z.enum(ORDER_STATUSES).nullable(),
      toStatus: z.enum(ORDER_STATUSES),
      /** Null means the worker made the change. */
      actorEmail: z.string().nullable(),
      message: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
});

export const orderStatusCountsSchema = z.record(
  z.enum(ORDER_STATUSES),
  z.number().int().min(0),
);
