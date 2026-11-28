import { Suspense } from "react";

import {
  DashboardSidebar,
  DashboardSidebarFallback,
} from "./dashboard-sidebar";

// No session check here: each page and action checks it before reading data.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* usePathname suspends on routes with unknown params, such as [id]. */}
      <Suspense fallback={<DashboardSidebarFallback />}>
        <DashboardSidebar />
      </Suspense>
      <main className="min-w-0 flex-1 p-6">{children}</main>
    </div>
  );
}
