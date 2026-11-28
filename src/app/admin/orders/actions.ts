"use server";

import { refresh } from "next/cache";

import { requireAdminPage } from "@/auth/current-user";
import { getDb } from "@/db";
import { orderIdSchema } from "@/domain/admin-orders";
import { DomainError } from "@/domain/errors";
import { retryOrder } from "@/services/admin-order-service";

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
    if (error instanceof DomainError) {
      return { error: error.message };
    }
    throw error;
  }

  refresh();
  return {};
}
