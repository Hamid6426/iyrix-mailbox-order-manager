import { Box, Text } from "@radix-ui/themes";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth/current-user";

export default function Home() {
  return (
    <Suspense
      fallback={
        <Box p="6">
          <Text size="2" color="gray">
            Loading...
          </Text>
        </Box>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}

/** Sends each visitor to the start page for their role. */
async function HomeRedirect(): Promise<never> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  redirect(user.role === "ADMIN" ? "/admin" : "/orders");
}
