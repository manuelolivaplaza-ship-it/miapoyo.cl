import {
  ArrowLeftIcon, BookOpenIcon, ChartNoAxesColumnIncreasingIcon, ChevronsLeftIcon,
  CircleHelpIcon, GraduationCapIcon, HistoryIcon, ShieldCheckIcon, SquarePenIcon, UserRoundIcon, UserRoundPlusIcon,
} from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const resources = [
  { href: "/sueldos", label: "Sueldos", icon: ChartNoAxesColumnIncreasingIcon },
  { href: "/carreras", label: "Carreras", icon: GraduationCapIcon },
  { href: "/guias", label: "Guías laborales", icon: BookOpenIcon },
]

interface AssistantSidebarProps {
  signedIn: boolean
  onNewConversation: () => void
  onHelp: () => void
  onHistory: () => void
  onRegister: (trigger: HTMLElement) => void
}

export function AssistantSidebar({ signedIn, onNewConversation, onHelp, onHistory, onRegister }: AssistantSidebarProps) {
  const id = useId()
  const [collapsed, setCollapsed] = useState(false)
  const labelClass = cn(
    "inline-block shrink-0 whitespace-nowrap motion-safe:transition-[opacity,translate] motion-safe:ease-out",
    collapsed ? "-translate-x-1.5 opacity-0 motion-safe:duration-100" : "motion-safe:delay-40 motion-safe:duration-150",
  )
  const buttonClass = "pointer-events-auto w-full min-h-11 justify-start gap-2.5 overflow-hidden px-3 text-[0.8125rem]"
  const itemClass = cn(buttonClass, "font-normal text-muted-foreground")
  const toggleLabel = collapsed ? "Expandir barra lateral" : "Plegar barra lateral"

  return (
    <aside
      id={id}
      aria-label="Herramientas del asistente"
      className={cn(
        "col-start-1 row-start-1 hidden min-h-0 overflow-x-hidden overflow-y-auto border-r bg-muted/45 [scrollbar-width:thin] lg:block motion-safe:transition-[width] motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.2,0.75,0.25,1)]",
        collapsed ? "w-16" : "w-52",
      )}
    >
      <div className="group/sidebar relative flex min-h-full flex-col px-2.5 py-3">
        <button
          type="button"
          data-sidebar-toggle=""
          aria-controls={id}
          aria-expanded={!collapsed}
          aria-label={toggleLabel}
          onClick={() => setCollapsed((value) => !value)}
          className="absolute inset-0 cursor-ew-resize focus-visible:-outline-offset-2"
        />
        {/* Los controles conservan sus propios clics sobre el fondo plegable. */}
        <div className="pointer-events-none relative flex flex-1 flex-col">
          <Button asChild variant="ghost" className={itemClass}>
            <Link href="/" title={collapsed ? "Volver al inicio" : undefined}>
              <ArrowLeftIcon aria-hidden="true" />
              <span className={labelClass}>Volver al inicio</span>
            </Link>
          </Button>
          <Button
            variant="outline"
            type="button"
            onClick={onNewConversation}
            title={collapsed ? "Nueva conversación" : undefined}
            className={cn(buttonClass, "mt-1.5 h-11")}
          >
            <SquarePenIcon aria-hidden="true" />
            <span className={labelClass}>Nueva conversación</span>
          </Button>
          {signedIn && (
            <Button type="button" variant="ghost" onClick={onHistory} title={collapsed ? "Historial" : undefined} className={cn(itemClass, "mt-1")}>
              <HistoryIcon aria-hidden="true" />
              <span className={labelClass}>Historial</span>
            </Button>
          )}
          <nav aria-label="Explorar MiApoyo" className="mt-2">
            <ul>
              {resources.map(({ icon: Icon, href, label }) => (
                <li key={href}>
                  <Button asChild variant="ghost" className={itemClass}>
                    <Link href={href} title={collapsed ? label : undefined}>
                      <Icon aria-hidden="true" />
                      <span className={labelClass}>{label}</span>
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>

          <div aria-hidden="true" className="flex min-h-13 flex-1 items-center">
            {!collapsed && (
              <span className="ml-px grid size-10 place-items-center rounded-lg border bg-background text-muted-foreground opacity-0 shadow-xs group-has-[[data-sidebar-toggle]:focus-visible]/sidebar:opacity-100 [@media(hover:none)]:opacity-100">
                <ChevronsLeftIcon className="size-[1.125rem]" />
              </span>
            )}
          </div>

          <div className="border-t pt-2">
            <Button type="button" variant="ghost" onClick={onHelp} title={collapsed ? "Cómo funciona" : undefined} className={itemClass}>
              <CircleHelpIcon aria-hidden="true" />
              <span className={labelClass}>Cómo funciona</span>
            </Button>
            <Button asChild variant="ghost" className={itemClass}>
              <Link href="/privacidad" title={collapsed ? "Privacidad" : undefined}>
                <ShieldCheckIcon aria-hidden="true" />
                <span className={labelClass}>Privacidad</span>
              </Link>
            </Button>
            {signedIn ? (
              <Button asChild variant="outline" className={cn(buttonClass, "mt-2 h-11")}>
                <Link href="/app" title={collapsed ? "Mi cuenta" : undefined}>
                  <UserRoundIcon aria-hidden="true" />
                  <span className={labelClass}>Mi cuenta</span>
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                onClick={(event) => onRegister(event.currentTarget)}
                title={collapsed ? "Crear cuenta" : undefined}
                className={cn(buttonClass, "mt-2 h-11")}
              >
                <UserRoundPlusIcon aria-hidden="true" />
                <span className={labelClass}>Crear cuenta</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
