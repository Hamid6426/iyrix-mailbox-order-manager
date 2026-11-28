import { Box, Flex } from "@radix-ui/themes";
import { Suspense } from "react";

import {
  DashboardSidebar,
  DashboardSidebarFallback,
} from "./dashboard-sidebar";

// No session check here: each page and action checks it before reading data.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Flex
      direction={{ initial: "column", md: "row" }}
      flexGrow="1"
      className="min-h-screen bg-gray-50"
    >
      {/* usePathname suspends on routes with unknown params, such as [id]. */}
      <Suspense fallback={<DashboardSidebarFallback />}>
        <DashboardSidebar />
      </Suspense>
      <Box asChild flexGrow="1" minWidth="0" p="6">
        <main>{children}</main>
      </Box>
    </Flex>
  );
}
