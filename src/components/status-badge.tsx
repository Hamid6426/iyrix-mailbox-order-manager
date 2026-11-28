import { Badge } from "@radix-ui/themes";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";

import { STATUS_LABELS } from "@/components/format";
import type { OrderStatus } from "@/lib/order-status";

type BadgeColor = "gray" | "blue" | "green" | "red";

const STATUS_META: Readonly<
  Record<OrderStatus, { color: BadgeColor; Icon: typeof Clock }>
> = {
  PENDING: { color: "gray", Icon: Clock },
  PROVISIONING: { color: "blue", Icon: Loader2 },
  ACTIVE: { color: "green", Icon: CheckCircle2 },
  FAILED: { color: "red", Icon: XCircle },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { color, Icon } = STATUS_META[status];

  return (
    <Badge color={color} variant="soft" radius="full">
      <Icon className="h-3 w-3" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </Badge>
  );
}
