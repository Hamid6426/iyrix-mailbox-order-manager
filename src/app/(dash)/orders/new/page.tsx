import { Box, Card, Flex, Heading, Text } from "@radix-ui/themes";
import type { Metadata } from "next";
import { Suspense } from "react";

import { requireCustomerPage } from "@/lib/auth/current-user";

import { OrderForm } from "./order-form";

export const metadata: Metadata = {
  title: "New order",
};

export default function NewOrderPage() {
  return (
    <Box maxWidth="480px">
      <Flex direction="column" gap="5">
        <Heading as="h1" size="6">
          New order
        </Heading>
        <Card size="4">
          <Suspense
            fallback={
              <Text size="2" color="gray">
                Loading form...
              </Text>
            }
          >
            <CustomerOrderForm />
          </Suspense>
        </Card>
      </Flex>
    </Box>
  );
}

// The Server Action checks the session again before creating anything.
async function CustomerOrderForm() {
  await requireCustomerPage();
  return <OrderForm />;
}
