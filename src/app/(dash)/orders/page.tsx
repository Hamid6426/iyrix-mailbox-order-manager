import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireCustomerPage } from "@/lib/auth/current-user";
import { getDb } from "@/db";
import { customerOrderListQuerySchema } from "@/schemas/customer-orders";
import { listCustomerOrders } from "@/services/customer-order-service";

import { formatDateTime, PROVIDER_LABELS } from "@/components/format";
import { StatusBadge } from "@/components/status-badge";

export const metadata: Metadata = {
  title: "My orders",
};

const cellClass = "px-3 py-2 align-top";
const pageLinkClass =
  "rounded-md border border-foreground/20 px-3 py-1 font-medium hover:bg-foreground/5";

export default function OrdersPage({ searchParams }: PageProps<"/orders">) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">My orders</h1>
      <Suspense fallback={<p>Loading orders...</p>}>
        <OrderList searchParams={searchParams} />
      </Suspense>
    </div>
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
    <div className="space-y-4">
      {orders.length === 0 ? (
        <p className="rounded-md border border-foreground/20 p-6 text-center text-sm">
          {total === 0 ? (
            <>
              No orders yet.{" "}
              <Link
                href="/orders/new"
                className="font-medium underline underline-offset-2"
              >
                Create your first order
              </Link>
            </>
          ) : (
            "No orders on this page."
          )}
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
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className={cellClass}>
                    <Link
                      href={`/orders/${order.id}`}
                      className="font-medium underline underline-offset-2"
                    >
                      {order.domain}
                    </Link>
                  </td>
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
              href={ordersHref(Math.min(page - 1, pageCount))}
              className={pageLinkClass}
            >
              Previous
            </Link>
          )}
          {page < pageCount && (
            <Link href={ordersHref(page + 1)} className={pageLinkClass}>
              Next
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
