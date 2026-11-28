import type { z } from "zod";

import type {
  customerOrderDetailSchema,
  customerOrderListQuerySchema,
  customerOrderListSchema,
  customerOrderSummarySchema,
} from "@/schemas/customer-orders.schema";

export type CustomerOrderListQuery = z.output<
  typeof customerOrderListQuerySchema
>;

export type CustomerOrderSummary = z.infer<typeof customerOrderSummarySchema>;

export type CustomerOrderList = z.infer<typeof customerOrderListSchema>;

export type CustomerOrderDetail = z.infer<typeof customerOrderDetailSchema>;
