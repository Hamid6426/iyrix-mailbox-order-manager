import { unstable_rethrow } from "next/navigation";

import { requireAdminApi } from "@/auth/current-user";
import { getDb } from "@/db";
import { orderListQuerySchema } from "@/domain/admin-orders";
import { toErrorResponse } from "@/http/error-response";
import { listOrders } from "@/services/admin-order-service";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAdminApi();
    const query = orderListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    return Response.json(await listOrders(getDb(), user, query));
  } catch (error) {
    unstable_rethrow(error);
    return toErrorResponse(error);
  }
}
