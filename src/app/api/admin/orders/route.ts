import { unstable_rethrow } from "next/navigation";

import { getDb } from "@/db";
import { requireAdminApi } from "@/lib/auth/current-user";
import { toErrorResponse } from "@/lib/http/error-response";
import { orderListQuerySchema } from "@/schemas/admin-orders.schema";
import { listOrders } from "@/services/admin-order.service";
import type { AdminOrderList } from "@/types/admin-orders.types";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAdminApi();
    const query = orderListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    return Response.json(
      (await listOrders(getDb(), user, query)) satisfies AdminOrderList,
    );
  } catch (error) {
    unstable_rethrow(error);
    return toErrorResponse(error);
  }
}
