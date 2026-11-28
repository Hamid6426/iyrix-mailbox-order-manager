import { Card, Flex, Grid, Heading, Text } from "@radix-ui/themes";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { STATUS_LABELS } from "@/components/format";
import { getDb } from "@/db";
import { requireAdminPage } from "@/lib/auth/current-user";
import { ORDER_STATUSES } from "@/lib/order-status";
import { getOrderStatusCounts } from "@/services/admin-order-service";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <Flex direction="column" gap="6">
      <Heading size="6" as="h1">
        Dashboard
      </Heading>
      <Suspense
        fallback={
          <Text size="2" color="gray" as="p">
            Loading order counts...
          </Text>
        }
      >
        <StatusCounts />
      </Suspense>
    </Flex>
  );
}

async function StatusCounts() {
  const user = await requireAdminPage();
  const counts = await getOrderStatusCounts(getDb(), user);

  return (
    <Grid columns={{ initial: "1", sm: "2", lg: "4" }} gap="4" asChild>
      <ul>
        {ORDER_STATUSES.map((status) => (
          <li key={status}>
            <Card asChild>
              <Link
                href={`/admin/orders?status=${status}`}
                className="block transition-colors hover:bg-gray-50"
              >
                <Flex direction="column" gap="2">
                  <Text size="2" weight="medium" color="gray">
                    {STATUS_LABELS[status]}
                  </Text>
                  <Text size="7" weight="bold">
                    {counts[status]}
                  </Text>
                </Flex>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </Grid>
  );
}
