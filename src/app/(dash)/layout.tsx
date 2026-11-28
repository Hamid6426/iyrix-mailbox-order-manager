import { Box } from "@radix-ui/themes";
import { Suspense } from "react";

import { CustomerSidebar, CustomerSidebarFallback } from "./customer-sidebar";

// No session check here: each page and action checks it before reading data.
export default function CustomerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* usePathname suspends on routes with unknown params, such as [id]. */}
      <Suspense fallback={<CustomerSidebarFallback />}>
        <CustomerSidebar />
      </Suspense>
      <Box asChild flexGrow="1" minWidth="0" p="6">
        <main>{children}</main>
      </Box>
    </div>
  );
}
