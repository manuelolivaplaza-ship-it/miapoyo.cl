"use client"

import {
  BarChart3Icon,
  BookOpenIcon,
  BriefcaseIcon,
  BuildingIcon,
  CalculatorIcon,
  ChevronRightIcon,
  FileTextIcon,
  GraduationCapIcon,
  LineChartIcon,
  ScaleIcon,
  SparklesIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useProfile } from "@/lib/alerts/use-local"
import { cn } from "@/lib/utils"

interface MenuItem {
  href: string
  label: string
  icon: LucideIcon
}

// Agrupado por lo que la persona viene a hacer, no por el mapa del sitio.
const groups: { title: string; items: MenuItem[] }[] = [
  {
    title: "Buscar trabajo",
    items: [
      { href: "/empleos", label: "Empleos", icon: BriefcaseIcon },
      { href: "/curriculum", label: "Currículum", icon: FileTextIcon },
      { href: "/asistente", label: "Asistente IA", icon: SparklesIcon },
    ],
  },
  {
    title: "Sueldos y datos",
    items: [
      { href: "/sueldos", label: "Sueldos por cargo", icon: WalletIcon },
      { href: "/carreras", label: "Carreras", icon: GraduationCapIcon },
      { href: "/datos/desempleo", label: "Desempleo en Chile", icon: LineChartIcon },
    ],
  },
  {
    title: "Herramientas",
    items: [
      { href: "/herramientas", label: "Calculadoras laborales", icon: CalculatorIcon },
      { href: "/guias", label: "Guías laborales", icon: BookOpenIcon },
    ],
  },
  {
    title: "Más",
    items: [
      { href: "/empresas", label: "Para empresas", icon: BuildingIcon },
      { href: "/metodologia", label: "Metodología y fuentes", icon: ScaleIcon },
      { href: "/datos", label: "Datos abiertos", icon: BarChart3Icon },
    ],
  },
]

interface MobileNavSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: (event: Event) => void
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function MobileNavSheet({ open, onOpenChange, onCloseAutoFocus }: MobileNavSheetProps) {
  const pathname = usePathname()
  const { profile } = useProfile()
  // Un solo ítem activo: el de ruta más larga que coincide (/datos/desempleo gana a /datos).
  const activeHref = groups
    .flatMap((g) => g.items)
    .filter((item) => isActive(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[88vw] max-w-sm gap-0 p-0" onCloseAutoFocus={onCloseAutoFocus}>
        <div className="border-b px-5 py-4">
          <SheetTitle className="text-base">Menú</SheetTitle>
          <SheetDescription className="sr-only">Secciones de MiApoyo</SheetDescription>
        </div>
        <nav aria-label="Menú móvil" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <section key={group.title} aria-labelledby={`menu-${group.title}`}>
              <h2
                id={`menu-${group.title}`}
                className="px-3 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase"
              >
                {group.title}
              </h2>
              <ul className="flex flex-col">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = href === activeHref
                  return (
                    <li key={href}>
                      <SheetClose asChild>
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-12 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors active:bg-muted",
                            active ? "bg-muted font-medium" : "hover:bg-muted/60",
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08]",
                              active ? "bg-foreground text-background" : "bg-background text-foreground",
                            )}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="flex-1">{label}</span>
                          <ChevronRightIcon className="size-4 text-muted-foreground/60" aria-hidden="true" />
                        </Link>
                      </SheetClose>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {profile ? (
            <SheetClose asChild>
              <Button asChild size="lg" className="col-span-2 rounded-full">
                <Link href="/app">Ir a mi app</Link>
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
