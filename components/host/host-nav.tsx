"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

export function HostNav({ slug, items }: { slug: string; items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Ceremony management" className="-mx-4 mb-8 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-white/10">
        {items.map((item) => {
          const href = `/ceremony/${slug}/${item.href}`;
          const active = item.href === "host" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={item.href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("inline-block border-b-2 px-4 py-3 text-sm font-medium transition-colors", active ? "border-gold text-snow" : "border-transparent text-muted hover:text-snow")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
