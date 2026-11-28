"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z, ZodError } from "zod";

import { requireCustomerPage } from "@/auth/current-user";
import { getDb } from "@/db";
import { DomainError } from "@/domain/errors";
import { createOrder } from "@/services/order-service";

export type CreateOrderState = {
  readonly error?: string;
  /** Validation messages by field name. */
  readonly fields?: Readonly<Record<string, readonly string[] | undefined>>;
};

export async function createOrderAction(
  _prevState: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  const user = await requireCustomerPage();
  const mailboxCount = formData.get("mailboxCount");
  const rawInput = {
    domain: formData.get("domain"),
    provider: formData.get("provider"),
    // An empty field stays missing, so it is not read as zero.
    mailboxCount: mailboxCount ? Number(mailboxCount) : undefined,
    idempotencyKey: formData.get("idempotencyKey"),
  };

  let orderId: string;
  try {
    const { order } = await createOrder(getDb(), user, rawInput);
    orderId = order.id;
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        error: "Check the order details and try again.",
        fields: z.flattenError(error).fieldErrors,
      };
    }
    if (error instanceof DomainError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath("/orders");
  redirect(`/orders/${orderId}`);
}
