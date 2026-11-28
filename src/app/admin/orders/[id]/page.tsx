import { Card, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type PropsWithChildren, Suspense } from "react";

import {
  formatDateTime,
  PROVIDER_LABELS,
  STATUS_LABELS,
} from "@/components/format";
import { StatusBadge } from "@/components/status-badge";
import { getDb } from "@/db";
import { requireAdminPage } from "@/lib/auth/current-user";
import { isErrorCode } from "@/lib/errors";
import { canTransition } from "@/lib/order-status";
import { getOrderDetail } from "@/services/admin-order-service";
import { RetryButton } from "../retry-button";

export const metadata: Metadata = {
  title: "Order details",
};

export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Flex direction="column" gap="6">
      <div>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>
      </div>
      <Suspense
        fallback={
          <Text size="2" color="gray" as="p">
            Loading order...
          </Text>
        }
      >
        <OrderDetail params={params} />
      </Suspense>
    </Flex>
  );
}

async function OrderDetail({
  params,
}: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  const user = await requireAdminPage();
  const { id } = await params;
  const order = await getOrderDetail(getDb(), user, id).catch(
    (error: unknown) => {
      if (isErrorCode(error, "NOT_FOUND")) {
        return null;
      }
      throw error;
    },
  );
  if (!order) {
    notFound();
  }

  return (
    <Flex direction="column" gap="8">
      <Card asChild>
        <section>
          <Flex direction="column" gap="4">
            <Heading size="6" as="h1" className="break-all">
              {order.domain}
            </Heading>
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Fact label="Order ID">{order.id}</Fact>
              <Fact label="Customer">{order.customerEmail}</Fact>
              <Fact label="Provider">{PROVIDER_LABELS[order.provider]}</Fact>
              <Fact label="Mailboxes">{order.mailboxCount}</Fact>
              <Fact label="Status">
                <StatusBadge status={order.status} />
              </Fact>
              <Fact label="Created">{formatDateTime(order.createdAt)}</Fact>
              <Fact label="Updated">{formatDateTime(order.updatedAt)}</Fact>
            </dl>
            {canTransition(order.status, "PENDING", "ADMIN") && (
              <RetryButton key={order.id} orderId={order.id} />
            )}
          </Flex>
        </section>
      </Card>

      <Flex direction="column" gap="3" asChild>
        <section>
          <Heading size="4" as="h2">
            Mailboxes
          </Heading>
          {order.mailboxes.length === 0 ? (
            <Text size="2" color="gray" as="p">
              No mailboxes.
            </Text>
          ) : (
            <Table.Root variant="surface">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeaderCell>Address</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>Error</Table.ColumnHeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {order.mailboxes.map((mailbox) => (
                  <Table.Row key={mailbox.id}>
                    <Table.Cell>{mailbox.address}</Table.Cell>
                    <Table.Cell>
                      <StatusBadge status={mailbox.status} />
                    </Table.Cell>
                    <Table.Cell>{mailbox.error ?? "None"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          )}
        </section>
      </Flex>

      <Flex direction="column" gap="3" asChild>
        <section>
          <Heading size="4" as="h2">
            Audit log
          </Heading>
          {order.events.length === 0 ? (
            <Text size="2" color="gray" as="p">
              No events yet.
            </Text>
          ) : (
            <Table.Root variant="surface">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeaderCell>Time</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>Change</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>By</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>Message</Table.ColumnHeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {order.events.map((event) => (
                  <Table.Row key={event.id}>
                    <Table.Cell className="whitespace-nowrap">
                      {formatDateTime(event.createdAt)}
                    </Table.Cell>
                    <Table.Cell>
                      {event.fromStatus
                        ? `${STATUS_LABELS[event.fromStatus]} to ${STATUS_LABELS[event.toStatus]}`
                        : `Created as ${STATUS_LABELS[event.toStatus]}`}
                    </Table.Cell>
                    <Table.Cell>{event.actorEmail ?? "Worker"}</Table.Cell>
                    <Table.Cell>{event.message ?? "None"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          )}
        </section>
      </Flex>
    </Flex>
  );
}

function Fact({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <Flex direction="column" gap="1">
      <Text size="1" weight="medium" color="gray" asChild>
        <dt>{label}</dt>
      </Text>
      <Text size="2" asChild className="break-all">
        <dd>{children}</dd>
      </Text>
    </Flex>
  );
}
