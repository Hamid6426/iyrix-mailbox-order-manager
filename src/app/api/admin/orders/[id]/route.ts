import { unstable_rethrow } from "next/navigation";

import { getDb } from "@/db";
import { requireAdminApi } from "@/lib/auth/current-user";
import { toErrorResponse } from "@/lib/http/error-response";
import { getOrderDetail } from "@/services/admin-order.service";
import type { AdminOrderDetailResponse } from "@/types/admin-orders.types";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/admin/orders/[id]">,
): Promise<Response> {
  try {
    const user = await requireAdminApi();
    const { id } = await context.params;

    const order = await getOrderDetail(getDb(), user, id);
    return Response.json({ order } satisfies AdminOrderDetailResponse);
  } catch (error) {
    unstable_rethrow(error);
    return toErrorResponse(error);
  }
}
