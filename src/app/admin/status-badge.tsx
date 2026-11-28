import type { OrderStatus } from "@/domain/order-status";

import { STATUS_LABELS } from "./format";

const STATUS_CLASSES: Readonly<Record<OrderStatus, string>> = {
  PENDING: "bg-foreground/10",
  PROVISIONING: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  ACTIVE: "bg-green-500/15 text-green-700 dark:text-green-300",
  FAILED: "bg-red-500/15 text-red-700 dark:text-red-300",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
