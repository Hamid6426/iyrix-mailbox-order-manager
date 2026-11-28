import type { z } from "zod";

import type {
  createOrderSchema,
  mailboxStatusSchema,
  providerSchema,
} from "@/schemas/order.schema";

export type Provider = z.infer<typeof providerSchema>;

export type MailboxStatus = z.infer<typeof mailboxStatusSchema>;

export type CreateOrderInput = z.output<typeof createOrderSchema>;
