"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useProfile } from "@/lib/alerts/use-local"
import { mainNav } from "@/lib/site"
import { cn } from "@/lib/utils"

const secondary = [
  { href: "/empleos/mis-ofertas", label: "Mis ofertas" },
  { href: "/alertas", label: "Alertas de empleo" },
  { href: "/guias", label: "Guías" },
]

interface MobileNavSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: (event: Event) => void
}

export default function MobileNavSheet({ open, onOpenChange, onCloseAutoFocus }: MobileNavSheetProps) {
  const pathname = usePathname()
  const { profile } = useProfile()
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[85vw] max-w-sm p-0" onCloseAutoFocus={onCloseAutoFocus}>
        <div className="border-b px-5 py-4">
          <SheetTitle className="text-base">Menú</SheetTitle>
          <SheetDescription className="sr-only">Secciones de MiApoyo</SheetDescription>
        </div>
        <nav aria-label="Menú móvil" className="flex flex-1 flex-col overflow-y-auto px-3 py-3">
          <ul className="flex flex-col">
            {[...mainNav, ...secondary].map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <li key={item.href}>
                  <SheetClose asChild>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-12 items-center rounded-md px-3 text-[0.9375rem] hover:bg-muted",
                        active && "font-medium",
                      )}
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="grid grid-cols-2 gap-2 border-t p-4">
          {profile ? (
            <SheetClose asChild>
              <Button asChild size="lg" className="col-span-2 rounded-full">
                <Link href="/panel">Mi panel</Link>
              </Button>
            </SheetClose>
          ) : (
            <>
              <SheetClose asChild>
                <Button asChild variant="outline" size="lg" className="rounded-full">
                  <Link href="/ingresar">Ingresar</Link>
                </Button>
              </SheetClose>
              <SheetClose asChild>
                <Button asChild size="lg" className="rounded-full">
                  <Link href="/registro">Crear cuenta</Link>
                </Button>
              </SheetClose>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
