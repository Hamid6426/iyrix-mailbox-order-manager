import {
  Button,
  Card,
  Flex,
  Heading,
  Link as RadixLink,
  Table,
  Text,
} from "@radix-ui/themes";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { formatDateTime, PROVIDER_LABELS } from "@/components/format";
import { StatusBadge } from "@/components/status-badge";
import { getDb } from "@/db";
import { requireCustomerPage } from "@/lib/auth/current-user";
import { customerOrderListQuerySchema } from "@/schemas/customer-orders";
import { listCustomerOrders } from "@/services/customer-order-service";

export const metadata: Metadata = {
  title: "My orders",
};

export default function OrdersPage({ searchParams }: PageProps<"/orders">) {
  return (
    <Flex direction="column" gap="6">
      <Flex align="center" justify="between" gap="4" wrap="wrap">
        <Heading as="h1" size="6">
          My orders
        </Heading>
        <Button asChild size="2">
          <Link href="/orders/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New order
          </Link>
        </Button>
      </Flex>
      <Suspense
        fallback={
          <Text size="2" color="gray">
            Loading orders...
          </Text>
        }
      >
        <OrderList searchParams={searchParams} />
      </Suspense>
    </Flex>
  );
}

function ordersHref(page: number) {
  return `/orders?page=${page}`;
}

async function OrderList({
  searchParams,
}: Pick<PageProps<"/orders">, "searchParams">) {
  const user = await requireCustomerPage();
  const query = customerOrderListQuerySchema.parse(await searchParams);
  const { orders, page, pageCount, total } = await listCustomerOrders(
    getDb(),
    user,
    query,
  );

  return (
    <Flex direction="column" gap="4">
      {orders.length === 0 ? (
        <Card size="3">
          <Flex justify="center" py="4">
            <Text size="2" color="gray">
              {total === 0 ? (
                <>
                  No orders yet.{" "}
                  <RadixLink asChild weight="medium">
                    <Link href="/orders/new">Create your first order</Link>
                  </RadixLink>
                </>
              ) : (
                "No orders on this page."
              )}
            </Text>
          </Flex>
        </Card>
      ) : (
        <Table.Root variant="surface">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Domain</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Provider</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Mailboxes</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Created</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {orders.map((order) => (
              <Table.Row key={order.id}>
                <Table.RowHeaderCell>
                  <RadixLink asChild weight="medium">
                    <Link href={`/orders/${order.id}`}>{order.domain}</Link>
                  </RadixLink>
                </Table.RowHeaderCell>
                <Table.Cell>{PROVIDER_LABELS[order.provider]}</Table.Cell>
                <Table.Cell>{order.mailboxCount}</Table.Cell>
                <Table.Cell>
                  <StatusBadge status={order.status} />
                </Table.Cell>
                <Table.Cell className="whitespace-nowrap">
                  {formatDateTime(order.createdAt)}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      <Flex asChild align="center" justify="between" gap="4" wrap="wrap">
        <nav aria-label="Pagination">
          <Text size="2" color="gray">
            Page {page} of {pageCount} ({total}{" "}
            {total === 1 ? "order" : "orders"})
          </Text>
          <Flex gap="2">
            {page > 1 && (
              <Button variant="outline" size="2" asChild>
                {/* From past the end, go straight back to the last page. */}
                <Link href={ordersHref(Math.min(page - 1, pageCount))}>
                  Previous
                </Link>
              </Button>
            )}
            {page < pageCount && (
              <Button variant="outline" size="2" asChild>
                <Link href={ordersHref(page + 1)}>Next</Link>
              </Button>
            )}
          </Flex>
        </nav>
      </Flex>
    </Flex>
  );
}
