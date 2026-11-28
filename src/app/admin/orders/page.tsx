import { Button, Card, Flex, Heading, Table, Text } from "@radix-ui/themes";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { formatDateTime, PROVIDER_LABELS, STATUS_LABELS } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { getDb } from "@/db";
import { requireAdminPage } from "@/lib/auth/current-user";
import { canTransition, ORDER_STATUSES } from "@/lib/order-status";
import { orderListPageQuerySchema } from "@/schemas/admin-orders.schema";
import { PROVIDERS } from "@/schemas/order.schema";
import { listOrders } from "@/services/admin-order.service";
import type { OrderListQuery } from "@/types/admin-orders.types";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "Orders",
};

const selectClass =
  "block rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 shadow-xs focus:border-indigo-500 focus:outline-none";

export default function OrdersPage({
  searchParams,
}: PageProps<"/admin/orders">) {
  return (
    <Flex direction="column" gap="6">
      <Heading size="6" as="h1">
        Orders
      </Heading>
      <Suspense
        fallback={
          <Text size="2" color="gray" as="p">
            Loading orders...
          </Text>
        }
      >
        <OrderList searchParams={searchParams} />
      </Suspense>
    </Flex>
  );
}

function ordersHref({ status, provider, page }: OrderListQuery) {
  const params = new URLSearchParams();
  if (status) {
    params.set("status", status);
  }
  if (provider) {
    params.set("provider", provider);
  }
  params.set("page", String(page));
  return `/admin/orders?${params}`;
}

async function OrderList({
  searchParams,
}: Pick<PageProps<"/admin/orders">, "searchParams">) {
  const user = await requireAdminPage();
  const query = orderListPageQuerySchema.parse(await searchParams);
  const { orders, page, pageCount, total } = await listOrders(
    getDb(),
    user,
    query,
  );

  return (
    <Flex direction="column" gap="4">
      {/* The key resets the selects when a link changes the filters. */}
      <Flex asChild wrap="wrap" align="end" gap="4">
        <form
          key={`${query.status}-${query.provider}`}
          method="get"
          action="/admin/orders"
        >
          <label className="space-y-1">
            <Text size="2" weight="medium" as="span" className="block">
              Status
            </Text>
            <select
              name="status"
              defaultValue={query.status ?? ""}
              className={selectClass}
            >
              <option value="">All</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <Text size="2" weight="medium" as="span" className="block">
              Provider
            </Text>
            <select
              name="provider"
              defaultValue={query.provider ?? ""}
              className={selectClass}
            >
              <option value="">All</option>
              {PROVIDERS.map((provider) => (
                <option key={provider} value={provider}>
                  {PROVIDER_LABELS[provider]}
                </option>
              ))}
            </select>
          </label>

          <Button type="submit" size="2">
            Apply
          </Button>
        </form>
      </Flex>

      {orders.length === 0 ? (
        <Card>
          <Text size="2" color="gray" align="center" as="p" className="py-4">
            {total === 0 ? "No orders found." : "No orders on this page."}
          </Text>
        </Card>
      ) : (
        <Table.Root variant="surface">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Domain</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Customer</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Provider</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Mailboxes</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Created</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>
                <span className="sr-only">Actions</span>
              </Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {orders.map((order) => (
              <Table.Row key={order.id}>
                <Table.Cell>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-800"
                  >
                    {order.domain}
                  </Link>
                </Table.Cell>
                <Table.Cell>{order.customerEmail}</Table.Cell>
                <Table.Cell>{PROVIDER_LABELS[order.provider]}</Table.Cell>
                <Table.Cell>{order.mailboxCount}</Table.Cell>
                <Table.Cell>
                  <StatusBadge status={order.status} />
                </Table.Cell>
                <Table.Cell className="whitespace-nowrap">
                  {formatDateTime(order.createdAt)}
                </Table.Cell>
                <Table.Cell>
                  {canTransition(order.status, "PENDING", "ADMIN") && (
                    <RetryButton orderId={order.id} />
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      <Flex asChild wrap="wrap" align="center" justify="between" gap="4">
        <nav aria-label="Pagination">
          <Text size="2" color="gray" as="p">
            Page {page} of {pageCount} ({total}{" "}
            {total === 1 ? "order" : "orders"})
          </Text>
          <Flex gap="2">
            {page > 1 && (
              <Button asChild variant="outline" size="2">
                <Link
                  // From past the end, go straight back to the last page.
                  href={ordersHref({
                    ...query,
                    page: Math.min(page - 1, pageCount),
                  })}
                >
                  Previous
                </Link>
              </Button>
            )}
            {page < pageCount && (
              <Button asChild variant="outline" size="2">
                <Link href={ordersHref({ ...query, page: page + 1 })}>
                  Next
                </Link>
              </Button>
            )}
          </Flex>
        </nav>
      </Flex>
    </Flex>
  );
}
