import { unstable_rethrow } from "next/navigation";

import { requireAdminApi } from "@/auth/current-user";
import { getDb } from "@/db";
import { toErrorResponse } from "@/http/error-response";
import { getOrderDetail, retryOrder } from "@/services/admin-order-service";

export async function POST(
  _request: Request,
  context: RouteContext<"/api/admin/orders/[id]/retry">,
): Promise<Response> {
  try {
    const user = await requireAdminApi();
    const { id } = await context.params;
    const database = getDb();

    await retryOrder(database, user, id);
    const order = await getOrderDetail(database, user, id);
    return Response.json({ order });
  } catch (error) {
    unstable_rethrow(error);
    return toErrorResponse(error);
  }
}
