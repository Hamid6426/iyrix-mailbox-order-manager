import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/db";
import {
  type OrderListQuery,
  orderListPageQuerySchema,
} from "@/schemas/admin-orders";
import { PROVIDERS } from "@/schemas/order";
import { canTransition, ORDER_STATUSES } from "@/lib/order-status";
import { listOrders } from "@/services/admin-order-service";

import {
  formatDateTime,
  PROVIDER_LABELS,
  STATUS_LABELS,
} from "@/components/format";
import { StatusBadge } from "@/components/status-badge";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "Orders",
};

const selectClass =
  "block rounded-md border border-foreground/20 bg-background px-3 py-2";
const cellClass = "px-3 py-2 align-top";
const pageLinkClass =
  "rounded-md border border-foreground/20 px-3 py-1 font-medium hover:bg-foreground/5";

export default function OrdersPage({
  searchParams,
}: PageProps<"/admin/orders">) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Orders</h1>
      <Suspense fallback={<p>Loading orders...</p>}>
        <OrderList searchParams={searchParams} />
      </Suspense>
    </div>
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
    <div className="space-y-4">
      {/* The key resets the selects when a link changes the filters. */}
      <form
        key={`${query.status}-${query.provider}`}
        method="get"
        action="/admin/orders"
        className="flex flex-wrap items-end gap-4"
      >
        <label className="space-y-1">
          <span className="block text-sm font-medium">Status</span>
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
          <span className="block text-sm font-medium">Provider</span>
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

        <button
          type="submit"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Apply
        </button>
      </form>

      {orders.length === 0 ? (
        <p className="rounded-md border border-foreground/20 p-6 text-center text-sm">
          {total === 0 ? "No orders found." : "No orders on this page."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-foreground/20">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-foreground/20">
              <tr>
                <th scope="col" className={cellClass}>
                  Domain
                </th>
                <th scope="col" className={cellClass}>
                  Customer
                </th>
                <th scope="col" className={cellClass}>
                  Provider
                </th>
                <th scope="col" className={cellClass}>
                  Mailboxes
                </th>
                <th scope="col" className={cellClass}>
                  Status
                </th>
                <th scope="col" className={cellClass}>
                  Created
                </th>
                <th scope="col" className={cellClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className={cellClass}>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-medium underline underline-offset-2"
                    >
                      {order.domain}
                    </Link>
                  </td>
                  <td className={cellClass}>{order.customerEmail}</td>
                  <td className={cellClass}>
                    {PROVIDER_LABELS[order.provider]}
                  </td>
                  <td className={cellClass}>{order.mailboxCount}</td>
                  <td className={cellClass}>
                    <StatusBadge status={order.status} />
                  </td>
                  <td className={`${cellClass} whitespace-nowrap`}>
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td className={cellClass}>
                    {canTransition(order.status, "PENDING", "ADMIN") && (
                      <RetryButton orderId={order.id} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <nav
        aria-label="Pagination"
        className="flex flex-wrap items-center justify-between gap-4 text-sm"
      >
        <p>
          Page {page} of {pageCount} ({total} {total === 1 ? "order" : "orders"}
          )
        </p>
        <div className="flex gap-2">
          {page > 1 && (
            <Link
              // From past the end, go straight back to the last page.
              href={ordersHref({
                ...query,
                page: Math.min(page - 1, pageCount),
              })}
              className={pageLinkClass}
            >
              Previous
            </Link>
          )}
          {page < pageCount && (
            <Link
              href={ordersHref({ ...query, page: page + 1 })}
              className={pageLinkClass}
            >
              Next
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
