import { z } from "zod";

import { ORDER_STATUSES } from "@/lib/order-status";
import { paginationMetaSchema } from "@/schemas/api.schema";
import { mailboxStatusSchema, providerSchema } from "@/schemas/order.schema";

export const CUSTOMER_PAGE_SIZE = 10;
const MAX_PAGE = 100_000;

/** An invalid or missing page number falls back to the first page. */
export const customerOrderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1),
});

export const customerOrderSummarySchema = z.object({
  id: z.string(),
  domain: z.string(),
  provider: providerSchema,
  mailboxCount: z.number(),
  status: z.enum(ORDER_STATUSES),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const customerOrderListSchema = paginationMetaSchema.extend({
  orders: z.array(customerOrderSummarySchema),
});

export const customerOrderDetailSchema = customerOrderSummarySchema.extend({
  mailboxes: z.array(
    z.object({
      id: z.string(),
      address: z.string(),
      status: mailboxStatusSchema,
      error: z.string().nullable(),
    }),
  ),
  /** Audit log, oldest first. Says who acted by role, never by email. */
  events: z.array(
    z.object({
      id: z.number(),
      fromStatus: z.enum(ORDER_STATUSES).nullable(),
      toStatus: z.enum(ORDER_STATUSES),
      actor: z.enum(["WORKER", "ADMIN", "CUSTOMER"]),
      message: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
});
