import Link from "next/link"
import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex h-10 shrink-0 items-center whitespace-nowrap text-[1.0625rem] font-semibold tracking-tight text-foreground", className)}
      aria-label="MiApoyo, ir al inicio"
    >
      Mi<span className="ink ml-px">Apoyo</span>
    </Link>
  )
}
