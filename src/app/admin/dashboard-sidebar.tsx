"use client";

import { Flex, Text } from "@radix-ui/themes";
import { LayoutDashboard, Package, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { LogoutButton } from "@/components/logout-button";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: Package },
] as const;

function currentState(pathname: string | null, href: string) {
  if (pathname === href) {
    return "page";
  }
  // "/admin" is a prefix of every admin page, so it only matches exactly.
  if (href !== "/admin" && pathname?.startsWith(`${href}/`)) {
    return "true";
  }
  return undefined;
}

function SidebarNav({ pathname }: { pathname: string | null }) {
  return (
    <aside className="border-b border-gray-200 bg-white p-4 md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <Flex align="center" gap="2" px="3" py="2" mb="3">
        <ShieldCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
        <Text size="3" weight="bold" className="text-gray-900">
          Admin
        </Text>
      </Flex>
      <nav aria-label="Admin">
        <ul className="flex gap-1 md:flex-col">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentState(pathname, href)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 aria-[current]:bg-indigo-50 aria-[current]:text-indigo-700"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-4 px-3">
        <LogoutButton />
      </div>
    </aside>
  );
}

export function DashboardSidebar() {
  return <SidebarNav pathname={usePathname()} />;
}

/** The same links with none marked active, shown until the path is known. */
export function DashboardSidebarFallback() {
  return <SidebarNav pathname={null} />;
}
