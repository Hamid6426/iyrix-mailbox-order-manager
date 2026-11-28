"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/orders", label: "My orders" },
  { href: "/orders/new", label: "New order" },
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
    <aside className="border-b border-foreground/20 p-4 md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <nav aria-label="Orders">
        <ul className="flex gap-1 md:flex-col">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentState(pathname, href)}
                className="block rounded-md px-3 py-2 text-sm font-medium hover:bg-foreground/5 aria-[current]:bg-foreground/10"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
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
