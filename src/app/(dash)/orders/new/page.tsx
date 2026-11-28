import type { Metadata } from "next";
import { Suspense } from "react";

import { requireCustomerPage } from "@/lib/auth/current-user";

import { OrderForm } from "./order-form";

export const metadata: Metadata = {
  title: "New order",
};

export default function NewOrderPage() {
  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-2xl font-semibold">New order</h1>
      <Suspense fallback={<p>Loading form...</p>}>
        <CustomerOrderForm />
      </Suspense>
    </div>
  );
}

// The Server Action checks the session again before creating anything.
async function CustomerOrderForm() {
  await requireCustomerPage();
  return <OrderForm />;
}
