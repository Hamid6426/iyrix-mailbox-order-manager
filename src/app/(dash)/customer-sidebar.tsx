"use client";

import { Package, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { LogoutButton } from "@/components/logout-button";

const LINKS = [
  { href: "/orders", label: "My orders", Icon: Package },
  { href: "/orders/new", label: "New order", Icon: Plus },
] as const;

function currentState(pathname: string | null, href: string) {
  if (pathname === href) {
    return "page";
  }
  // "/orders" is also a prefix of other links, which mark themselves.
  if (
    pathname?.startsWith(`${href}/`) &&
    !LINKS.some((link) => link.href === pathname)
  ) {
    return "true";
  }
  return undefined;
}

function SidebarNav({ pathname }: { pathname: string | null }) {
  return (
    <aside className="border-b border-slate-200 bg-slate-50/60 p-4 md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <nav aria-label="Orders">
        <ul className="flex gap-1 md:flex-col">
          {LINKS.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentState(pathname, href)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 aria-[current]:bg-blue-50 aria-[current]:text-blue-700"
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

export function CustomerSidebar() {
  return <SidebarNav pathname={usePathname()} />;
}

/** The same links with none marked active, shown until the path is known. */
export function CustomerSidebarFallback() {
  return <SidebarNav pathname={null} />;
}
