"use client"

import {
  ArrowUpRightIcon,
  BriefcaseBusinessIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MessagesSquareIcon,
  TargetIcon,
  UserRoundIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useState, type ReactNode } from "react"
import { LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { currentLevel } from "@/lib/account/levels"
import { useProfile } from "@/lib/alerts/use-local"
import { useCatalog } from "@/lib/jobs/catalog-client"
import {
  computeRadar,
  effectiveRadarPreferences,
  type CargoRefOption,
  type RegionRefOption,
} from "@/lib/jobs/radar"
import { hydratePlatformForUser, usePlatformStore } from "@/lib/platform/client-store"
import { cn } from "@/lib/utils"

interface NavEntry {
  href: string
  label: string
  shortLabel: string
  group: "principal" | "herramientas" | "cuenta"
  icon: typeof LayoutDashboardIcon
  exact?: boolean
}

const NAV_ITEMS: NavEntry[] = [
  { href: "/app", label: "Resumen", shortLabel: "Resumen", group: "principal", icon: LayoutDashboardIcon, exact: true },
  { href: "/app/empleos", label: "Radar y postulaciones", shortLabel: "Empleos", group: "principal", icon: BriefcaseBusinessIcon },
  { href: "/app/cv", label: "Currículum", shortLabel: "CV", group: "herramientas", icon: FileTextIcon },
  { href: "/app/asistente", label: "Asistente y entrevistas", shortLabel: "Asistente", group: "herramientas", icon: MessagesSquareIcon },
  { href: "/app/perfil", label: "Perfil y cuenta", shortLabel: "Perfil", group: "cuenta", icon: UserRoundIcon },
]

function isItemActive(pathname: string, item: NavEntry) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

function isGuestAllowedPath(pathname: string) {
  return (
    pathname === "/app/cv" ||
    pathname.startsWith("/app/cv/") ||
    pathname === "/app/asistente" ||
    pathname.startsWith("/app/asistente/") ||
    pathname === "/app/empleos" ||
    pathname.startsWith("/app/empleos/")
  )
}

export function AppShell({
  children,
  cargos,
  regions,
}: {
  children: ReactNode
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
}) {
  const pathname = usePathname()
  const router = useRouter()
  const sidebarId = useId()
  const { ready, profile } = useProfile()
  const platform = usePlatformStore()
  const { catalog } = useCatalog()
  const [collapsed, setCollapsed] = useState(false)

  const guestAllowed = isGuestAllowedPath(pathname || "")

  useEffect(() => {
    hydratePlatformForUser(profile?.id, profile?.email)
  }, [profile?.id, profile?.email])

  useEffect(() => {
    if (ready && !profile && !guestAllowed) {
      router.replace(`/ingresar?seguir=${encodeURIComponent(pathname || "/app")}`)
    }
  }, [ready, profile, guestAllowed, pathname, router])

  if (!ready) {
    return (
      <div data-app-workspace className="min-h-dvh bg-[#F6F6F5] py-12">
        <div className="container-page max-w-4xl">
          <LoadingRows rows={4} label="Abriendo tu espacio de trabajo" />
        </div>
      </div>
    )
  }

  if (!profile && !guestAllowed) {
    return (
      <div data-app-workspace className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#F6F6F5] px-4 text-center">
        <p className="text-sm font-medium">Ingresa a tu cuenta para usar tu espacio de trabajo en MiApoyo.</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button asChild size="sm" className="min-h-10 rounded-lg px-4">
            <Link href={`/ingresar?seguir=${encodeURIComponent(pathname || "/app")}`}>Iniciar sesión</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="min-h-10 rounded-lg bg-background px-4">
            <Link href={`/registro?seguir=${encodeURIComponent(pathname || "/app")}`}>Crear cuenta gratis</Link>
          </Button>
        </div>
      </div>
    )
  }

  const isGuest = !profile
  const guestAuthQuery = `?seguir=${encodeURIComponent(pathname || "/app/cv")}`
  const guestBanner = isGuest ? (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] bg-[#FAFAFA] px-4 py-2 text-xs text-muted-foreground sm:px-6"
    >
      <p className="min-w-0 flex-1">
        Estás usando MiApoyo sin cuenta. Tus datos se guardan solo en este navegador.
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`/registro${guestAuthQuery}`}
          className="inline-flex min-h-8 items-center rounded-md bg-foreground px-2.5 font-medium text-background transition-colors hover:bg-foreground/85"
        >
          Crear cuenta gratis para sincronizar
        </Link>
        <Link
          href={`/ingresar${guestAuthQuery}`}
          className="inline-flex min-h-8 items-center rounded-md px-2 font-medium text-foreground underline underline-offset-4 hover:no-underline"
        >
          Ingresar
        </Link>
      </div>
    </div>
  ) : null

  const effectiveRadar = effectiveRadarPreferences(
    profile,
    platform.resumeSummary.extractedSkills,
    platform.resumeSummary.extractedYears,
    cargos,
  )
  const radarSnapshot = catalog
    ? computeRadar({
        radar: effectiveRadar,
        offers: catalog.offers,
        applications: platform.applications,
        cargos,
        regions,
      })
    : null

  const activeCount = radarSnapshot ? radarSnapshot.unreviewed.length : 0
  const trackedCount = Object.values(platform.applications).filter((a) => a.status !== "descartada").length
  const isFullCanvasEditor = pathname === "/app/cv/editor"

  if (isFullCanvasEditor) {
    return (
      <div data-app-workspace className="flex min-h-dvh flex-col bg-background">
        {guestBanner}
        {children}
      </div>
    )
  }

  const groups: { id: NavEntry["group"]; title: string }[] = [
    { id: "principal", title: "Búsqueda" },
    { id: "herramientas", title: "Herramientas" },
    { id: "cuenta", title: "Configuración" },
  ]

  const userInitial = profile
    ? (profile.name?.trim()?.[0] || profile.email?.trim()?.[0] || "M").toUpperCase()
    : "I"
  const regionLabel = effectiveRadar.region
    ? (regions.find((r) => r.slug === effectiveRadar.region)?.name ?? effectiveRadar.region)
    : "Todo Chile"
  const toggleLabel = collapsed ? "Expandir barra lateral" : "Plegar barra lateral"
  const level = currentLevel(profile)
  const labelTransition = cn(
    "min-w-0 flex-1 truncate motion-safe:transition-[opacity,translate] motion-safe:ease-out",
    collapsed ? "-translate-x-1.5 opacity-0 motion-safe:duration-100" : "motion-safe:delay-40 motion-safe:duration-150",
  )

  return (
    <div
      data-app-workspace
      className="flex min-h-dvh flex-col bg-[#F1F1EE] text-foreground lg:h-dvh lg:flex-row lg:overflow-hidden"
    >
      {/* Cabecera compacta móvil */}
      <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between border-b border-black/[0.08] bg-background px-4 lg:hidden">
        <Link href="/app" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="inline-flex size-5 items-center justify-center rounded-[5px] bg-foreground text-[0.6875rem] font-bold text-background">
            M
          </span>
          <span>MiApoyo</span>
        </Link>
        <Link
          href="/sueldos"
          className="inline-flex min-h-10 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Datos INE
          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      {/* Riel lateral de escritorio: clic en cualquier espacio vacío pliega o despliega (cursor-ew-resize) */}
      <aside
        id={sidebarId}
        aria-label="Navegación de tu plataforma"
        className={cn(
          "hidden shrink-0 select-none overflow-x-hidden overflow-y-auto [scrollbar-width:thin] lg:block lg:h-dvh motion-safe:transition-[width] motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.2,0.75,0.25,1)]",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className="group/sidebar relative flex min-h-full flex-col px-2.5 py-3">
          <button
            type="button"
            data-sidebar-toggle=""
            aria-controls={sidebarId}
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            onClick={() => setCollapsed((v) => !v)}
            className="absolute inset-0 cursor-ew-resize focus-visible:-outline-offset-2"
          />

          {/* Los enlaces conservan sus clics sobre el fondo plegable */}
          <div className="pointer-events-none relative flex flex-1 flex-col">
            <div className={cn("flex h-10 items-center", collapsed ? "justify-center" : "px-1.5")}>
              <Link
                href="/"
                title={collapsed ? "Ir al inicio de MiApoyo" : undefined}
                className="pointer-events-auto inline-flex min-h-9 items-center gap-2 rounded-lg px-1.5 text-sm font-semibold tracking-tight transition-colors hover:bg-black/[0.05]"
              >
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-foreground text-[0.6875rem] font-bold text-background">
                  M
                </span>
                {!collapsed && (
                  <>
                    <span>MiApoyo</span>
                    <span className="rounded bg-black/[0.06] px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                      App
                    </span>
                  </>
                )}
              </Link>
            </div>

            {!collapsed && (
              <div className="mt-2 pb-1">
                <Link
                  href="/app/empleos?vista=preferencias"
                  className="pointer-events-auto group flex items-center justify-between gap-2 rounded-xl border border-black/[0.08] bg-background px-3 py-2 shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-colors hover:border-black/20"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-muted-foreground">
                      <TargetIcon className="size-3 shrink-0 text-foreground" aria-hidden="true" />
                      <span>{effectiveRadar.roles.length > 0 ? "Objetivo activo" : "Definir objetivo"}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                      {effectiveRadar.roles[0] ?? "Elegir cargo buscado"}
                    </p>
                    <p className="truncate text-[0.6875rem] text-muted-foreground">
                      {effectiveRadar.locationMode === "remoto" ? "Solo remoto" : regionLabel}
                    </p>
                  </div>
                  <ChevronRightIcon
                    className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            )}

            {/* Navegación principal */}
            <nav aria-label="Secciones de la plataforma" className="mt-3 space-y-3.5">
              {groups.map((group) => {
                const items = NAV_ITEMS.filter((i) => i.group === group.id)
                return (
                  <div key={group.id}>
                    {!collapsed && (
                      <p className="mb-1 px-2.5 text-[0.6875rem] font-medium text-muted-foreground/85">{group.title}</p>
                    )}
                    <ul className="space-y-0.5">
                      {items.map((item) => {
                        const active = isItemActive(pathname, item)
                        const Icon = item.icon
                        const badge =
                          item.href === "/app/empleos"
                            ? trackedCount > 0
                              ? trackedCount
                              : activeCount > 0
                                ? activeCount
                                : 0
                            : 0
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              aria-current={active ? "page" : undefined}
                              title={collapsed ? item.label : undefined}
                              className={cn(
                                "pointer-events-auto flex min-h-9 items-center gap-2.5 overflow-hidden rounded-lg px-2.5 text-[0.8125rem] transition-all",
                                collapsed && "mx-auto size-10 justify-center px-0",
                                active
                                  ? "bg-background font-medium text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-black/[0.08]"
                                  : "text-muted-foreground hover:bg-black/[0.05] hover:text-foreground",
                              )}
                            >
                              <Icon
                                className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")}
                                strokeWidth={active ? 2 : 1.75}
                                aria-hidden="true"
                              />
                              {collapsed ? (
                                <span className="sr-only">{item.label}</span>
                              ) : (
                                <span className={labelTransition}>{item.label}</span>
                              )}
                              {badge > 0 && !collapsed && (
                                <span
                                  className={cn(
                                    "rounded px-1.5 py-0.5 text-[0.6875rem] font-medium tabular-nums",
                                    active ? "bg-muted text-foreground" : "text-muted-foreground",
                                  )}
                                >
                                  {badge}
                                </span>
                              )}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </nav>

            {/* Zona libre interactiva: muestra indicador al enfocar con teclado o en pantallas táctiles */}
            <div aria-hidden="true" className="flex min-h-12 flex-1 items-center">
              {!collapsed && (
                <span className="ml-1 grid size-9 place-items-center rounded-lg border bg-background text-muted-foreground opacity-0 shadow-xs group-has-[[data-sidebar-toggle]:focus-visible]/sidebar:opacity-100 [@media(hover:none)]:opacity-100">
                  <ChevronsLeftIcon className="size-4" />
                </span>
              )}
            </div>

            {/* Pie del riel lateral */}
            <div className="space-y-1 border-t border-black/[0.07] pt-2.5">
              {!collapsed ? (
                <>
                  <Link
                    href="/sueldos"
                    className="pointer-events-auto flex min-h-8 items-center justify-between rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground"
                  >
                    <span>Consultar datos INE</span>
                    <ArrowUpRightIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                  {profile ? (
                    <Link
                      href="/app/perfil"
                      className="pointer-events-auto flex min-h-10 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-black/[0.05]"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-black/10 bg-background text-xs font-semibold text-foreground"
                      >
                        {userInitial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="truncate text-xs font-medium text-foreground">{profile.name || "Mi cuenta"}</p>
                          <span className="shrink-0 rounded bg-black/[0.06] px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground tabular-nums">
                            Nivel {level}
                          </span>
                        </div>
                        <p className="truncate text-[0.6875rem] text-muted-foreground">{profile.email}</p>
                      </div>
                    </Link>
                  ) : (
                    <Link
                      href={`/ingresar${guestAuthQuery}`}
                      className="pointer-events-auto flex min-h-10 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-black/[0.05]"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-black/10 bg-background text-xs font-semibold text-foreground"
                      >
                        {userInitial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">Modo invitado</p>
                        <p className="truncate text-[0.6875rem] text-muted-foreground">Crear cuenta gratis</p>
                      </div>
                    </Link>
                  )}
                </>
              ) : (
                <Link
                  href={profile ? "/app/perfil" : `/ingresar${guestAuthQuery}`}
                  title={profile ? `${profile.email ?? "Mi perfil"} · Nivel ${level}` : "Modo invitado · Ingresar"}
                  aria-label={profile ? "Mi perfil" : "Modo invitado"}
                  className="pointer-events-auto mx-auto flex size-9 items-center justify-center rounded-full border border-black/10 bg-background text-xs font-semibold text-foreground hover:border-black/25"
                >
                  {userInitial}
                </Link>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Ventana interior con las 4 esquinas redondeadas visibles en todo momento */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pb-18 lg:py-2.5 lg:pr-2.5 lg:pl-0.5">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background lg:rounded-[1.35rem] lg:border lg:border-black/[0.09] lg:shadow-[0_2px_12px_-4px_rgb(0_0_0/0.07)]">
          {guestBanner}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-clip">{children}</div>
        </div>
      </div>

      {/* Navegación inferior fija en móvil y tablet */}
      <nav
        aria-label="Navegación móvil de tu plataforma"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.08] bg-background/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs lg:hidden"
      >
        <ul className="grid grid-cols-5 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isItemActive(pathname, item)
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[0.6875rem] transition-colors",
                    active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-6 w-9 items-center justify-center rounded-md transition-colors",
                      active && "bg-foreground text-background",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate">{item.shortLabel}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
