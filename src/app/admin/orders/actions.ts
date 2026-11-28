"use server";

import { refresh } from "next/cache";

import { getDb } from "@/db";
import { requireAdminPage } from "@/lib/auth/current-user";
import { isDomainError } from "@/lib/errors";
import { orderIdSchema } from "@/schemas/admin-orders.schema";
import { retryOrder } from "@/services/admin-order.service";

export type RetryOrderState = {
  readonly error?: string;
};

export async function retryOrderAction(
  _prevState: RetryOrderState,
  formData: FormData,
): Promise<RetryOrderState> {
  const user = await requireAdminPage();
  const orderId = orderIdSchema.safeParse(formData.get("orderId"));
  if (!orderId.success) {
    return { error: "Invalid order id." };
  }

  try {
    await retryOrder(getDb(), user, orderId.data);
  } catch (error) {
    if (isDomainError(error)) {
      return { error: error.message };
    }
    throw error;
  }

  refresh();
  return {};
}
