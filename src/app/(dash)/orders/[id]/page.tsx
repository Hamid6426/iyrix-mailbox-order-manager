import {
  Card,
  DataList,
  Flex,
  Heading,
  Link as RadixLink,
  Table,
  Text,
} from "@radix-ui/themes";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  formatDateTime,
  PROVIDER_LABELS,
  STATUS_LABELS,
} from "@/components/format";
import { StatusBadge } from "@/components/status-badge";
import { getDb } from "@/db";
import { requireCustomerPage } from "@/lib/auth/current-user";
import { isErrorCode } from "@/lib/errors";
import type { Actor } from "@/lib/order-status";
import { getCustomerOrder } from "@/services/customer-order-service";

export const metadata: Metadata = {
  title: "Order details",
};

const ACTOR_LABELS: Readonly<Record<Actor, string>> = {
  CUSTOMER: "You",
  ADMIN: "Support",
  WORKER: "System",
};

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <Flex direction="column" gap="6">
      <div>
        <RadixLink asChild size="2" weight="medium">
          <Link href="/orders" className="inline-flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to orders
          </Link>
        </RadixLink>
      </div>
      <Suspense
        fallback={
          <Text size="2" color="gray">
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
}: Pick<PageProps<"/orders/[id]">, "params">) {
  const user = await requireCustomerPage();
  const { id } = await params;
  const order = await getCustomerOrder(getDb(), user, id).catch(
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
    <Flex direction="column" gap="6">
      <Card size="3">
        <Flex direction="column" gap="4">
          <Heading as="h1" size="6" className="break-all">
            {order.domain}
          </Heading>
          <DataList.Root size="2">
            <DataList.Item>
              <DataList.Label minWidth="100px">Order ID</DataList.Label>
              <DataList.Value className="break-all">{order.id}</DataList.Value>
            </DataList.Item>
            <DataList.Item>
              <DataList.Label minWidth="100px">Provider</DataList.Label>
              <DataList.Value>{PROVIDER_LABELS[order.provider]}</DataList.Value>
            </DataList.Item>
            <DataList.Item>
              <DataList.Label minWidth="100px">Mailboxes</DataList.Label>
              <DataList.Value>{order.mailboxCount}</DataList.Value>
            </DataList.Item>
            <DataList.Item>
              <DataList.Label minWidth="100px">Status</DataList.Label>
              <DataList.Value>
                <StatusBadge status={order.status} />
              </DataList.Value>
            </DataList.Item>
            <DataList.Item>
              <DataList.Label minWidth="100px">Created</DataList.Label>
              <DataList.Value>{formatDateTime(order.createdAt)}</DataList.Value>
            </DataList.Item>
            <DataList.Item>
              <DataList.Label minWidth="100px">Updated</DataList.Label>
              <DataList.Value>{formatDateTime(order.updatedAt)}</DataList.Value>
            </DataList.Item>
          </DataList.Root>
        </Flex>
      </Card>

      <Flex direction="column" gap="3">
        <Heading as="h2" size="4">
          Mailboxes
        </Heading>
        {order.mailboxes.length === 0 ? (
          <Text size="2" color="gray">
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
                  <Table.RowHeaderCell>{mailbox.address}</Table.RowHeaderCell>
                  <Table.Cell>
                    <StatusBadge status={mailbox.status} />
                  </Table.Cell>
                  <Table.Cell>{mailbox.error ?? "None"}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Flex>

      <Flex direction="column" gap="3">
        <Heading as="h2" size="4">
          Audit log
        </Heading>
        {order.events.length === 0 ? (
          <Text size="2" color="gray">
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
                  <Table.Cell>{ACTOR_LABELS[event.actor]}</Table.Cell>
                  <Table.Cell>{event.message ?? "None"}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Flex>
    </Flex>
  );
}
