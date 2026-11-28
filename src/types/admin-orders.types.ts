import type { z } from "zod";

import type {
  adminOrderDetailSchema,
  adminOrderListSchema,
  adminOrderSummarySchema,
  orderListQuerySchema,
  orderStatusCountsSchema,
} from "@/schemas/admin-orders.schema";

export type OrderListQuery = z.output<typeof orderListQuerySchema>;

export type AdminOrderSummary = z.infer<typeof adminOrderSummarySchema>;

export type AdminOrderList = z.infer<typeof adminOrderListSchema>;

export type AdminOrderDetail = z.infer<typeof adminOrderDetailSchema>;

export type OrderStatusCounts = Readonly<
  z.infer<typeof orderStatusCountsSchema>
>;

export type AdminOrderDetailResponse = {
  readonly order: AdminOrderDetail;
};
