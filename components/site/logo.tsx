import Link from "next/link"
import { cn } from "@/lib/utils"

// Logo provisional: el nombre en texto. Reemplazar cuando exista un logo aprobado.
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex h-10 items-center text-[1.0625rem] font-semibold tracking-tight", className)}
      aria-label="MiApoyo, ir al inicio"
    >
      Mi<span className="ink ml-px">Apoyo</span>
    </Link>
  )
}
