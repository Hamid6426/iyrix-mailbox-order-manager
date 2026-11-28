import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/db";
import { ORDER_STATUSES } from "@/lib/order-status";
import { getOrderStatusCounts } from "@/services/admin-order-service";

import { STATUS_LABELS } from "@/components/format";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p>Loading order counts...</p>}>
        <StatusCounts />
      </Suspense>
    </div>
  );
}

async function StatusCounts() {
  const user = await requireAdminPage();
  const counts = await getOrderStatusCounts(getDb(), user);

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {ORDER_STATUSES.map((status) => (
        <li key={status}>
          <Link
            href={`/admin/orders?status=${status}`}
            className="block space-y-2 rounded-md border border-foreground/20 p-4 hover:bg-foreground/5"
          >
            <span className="block text-sm font-medium">
              {STATUS_LABELS[status]}
            </span>
            <span className="block text-3xl font-semibold">
              {counts[status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
