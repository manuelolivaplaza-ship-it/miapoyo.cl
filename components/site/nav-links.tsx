"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { mainNav } from "@/lib/site"
import { cn } from "@/lib/utils"

function isActive(pathname: string, href: string) {
  const base = href.startsWith("/datos") ? "/datos" : href
  return pathname === base || pathname.startsWith(`${base}/`)
}

export function NavLinks() {
  const pathname = usePathname()
  return (
    <ul className="flex items-center gap-0.5">
      {mainNav.map((item) => {
        const active = isActive(pathname, item.href)
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-4 text-sm text-foreground/75 transition-colors hover:bg-foreground/8 hover:text-foreground",
                active && "bg-foreground/10 font-medium text-foreground",
              )}
            >
              {item.label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
