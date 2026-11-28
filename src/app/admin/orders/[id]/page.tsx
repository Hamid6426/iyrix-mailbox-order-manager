import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type PropsWithChildren, Suspense } from "react";

import { requireAdminPage } from "@/auth/current-user";
import { getDb } from "@/db";
import { NotFoundError } from "@/domain/errors";
import { canTransition } from "@/domain/order-status";
import { getOrderDetail } from "@/services/admin-order-service";

import {
  formatDateTime,
  PROVIDER_LABELS,
  STATUS_LABELS,
} from "@/components/format";
import { StatusBadge } from "@/components/status-badge";
import { RetryButton } from "../retry-button";

export const metadata: Metadata = {
  title: "Order details",
};

const tableWrapperClass =
  "overflow-x-auto rounded-md border border-foreground/20";
const cellClass = "px-3 py-2 align-top";

export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <div className="space-y-6">
      <Link
        href="/admin/orders"
        className="text-sm font-medium underline underline-offset-2"
      >
        Back to orders
      </Link>
      <Suspense fallback={<p>Loading order...</p>}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

async function OrderDetail({
  params,
}: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  const user = await requireAdminPage();
  const { id } = await params;
  const order = await getOrderDetail(getDb(), user, id).catch(
    (error: unknown) => {
      if (error instanceof NotFoundError) {
        return null;
      }
      throw error;
    },
  );
  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold break-all">{order.domain}</h1>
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
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Mailboxes</h2>
        {order.mailboxes.length === 0 ? (
          <p className="text-sm">No mailboxes.</p>
        ) : (
          <div className={tableWrapperClass}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-foreground/20">
                <tr>
                  <th scope="col" className={cellClass}>
                    Address
                  </th>
                  <th scope="col" className={cellClass}>
                    Status
                  </th>
                  <th scope="col" className={cellClass}>
                    Error
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/10">
                {order.mailboxes.map((mailbox) => (
                  <tr key={mailbox.id}>
                    <td className={cellClass}>{mailbox.address}</td>
                    <td className={cellClass}>
                      <StatusBadge status={mailbox.status} />
                    </td>
                    <td className={cellClass}>{mailbox.error ?? "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Audit log</h2>
        {order.events.length === 0 ? (
          <p className="text-sm">No events yet.</p>
        ) : (
          <div className={tableWrapperClass}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-foreground/20">
                <tr>
                  <th scope="col" className={cellClass}>
                    Time
                  </th>
                  <th scope="col" className={cellClass}>
                    Change
                  </th>
                  <th scope="col" className={cellClass}>
                    By
                  </th>
                  <th scope="col" className={cellClass}>
                    Message
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/10">
                {order.events.map((event) => (
                  <tr key={event.id}>
                    <td className={`${cellClass} whitespace-nowrap`}>
                      {formatDateTime(event.createdAt)}
                    </td>
                    <td className={cellClass}>
                      {event.fromStatus
                        ? `${STATUS_LABELS[event.fromStatus]} to ${STATUS_LABELS[event.toStatus]}`
                        : `Created as ${STATUS_LABELS[event.toStatus]}`}
                    </td>
                    <td className={cellClass}>
                      {event.actorEmail ?? "Worker"}
                    </td>
                    <td className={cellClass}>{event.message ?? "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Fact({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <div className="space-y-1">
      <dt className="font-medium text-foreground/60">{label}</dt>
      <dd className="break-all">{children}</dd>
    </div>
  );
}
