import type { OrderStatus } from "@/lib/order-status";
import type { Provider } from "@/schemas/order.schema";

export const STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  PENDING: "Pending",
  PROVISIONING: "Provisioning",
  ACTIVE: "Active",
  FAILED: "Failed",
};

export const PROVIDER_LABELS: Readonly<Record<Provider, string>> = {
  GOOGLE: "Google",
  MICROSOFT: "Microsoft",
};

// A fixed time zone keeps the output the same on every server.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});

export function formatDateTime(date: Date): string {
  return `${dateTimeFormat.format(date)} UTC`;
}
