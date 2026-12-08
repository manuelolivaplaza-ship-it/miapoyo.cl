"use client"

import {
  ArrowUpRightIcon,
  BookOpenIcon,
  BriefcaseBusinessIcon,
  ChartColumnIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MessagesSquareIcon,
  PanelLeftIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useState, type ReactNode } from "react"
import { LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { completedLevelsCount } from "@/lib/account/levels"
import type { LocalProfile } from "@/lib/alerts/types"
import { useProfile } from "@/lib/alerts/use-local"
import { useCatalog } from "@/lib/jobs/catalog-client"
import {
  computeRadar,
  effectiveRadarPreferences,
  type CargoRefOption,
  type RegionRefOption,
} from "@/lib/jobs/radar"
import { hydratePlatformForUser, usePlatformStore } from "@/lib/platform/client-store"
import type { RadarPreferences } from "@/lib/platform/types"
import { cn } from "@/lib/utils"
import { ObjectiveSwitcher } from "./objective-switcher"

interface NavEntry {
  href: string
  label: string
  shortLabel: string
  icon: typeof LayoutDashboardIcon
  exact?: boolean
}

/** Destinos principales. Perfil va al pie del riel (escritorio) y en la barra inferior (móvil). */
const NAV_ITEMS: NavEntry[] = [
  { href: "/app", label: "Resumen", shortLabel: "Resumen", icon: LayoutDashboardIcon, exact: true },
  { href: "/app/empleos", label: "Empleos", shortLabel: "Empleos", icon: BriefcaseBusinessIcon },
  { href: "/app/cv", label: "Currículum", shortLabel: "CV", icon: FileTextIcon },
  { href: "/app/asistente", label: "Asistente", shortLabel: "Asistente", icon: MessagesSquareIcon },
]
const PROFILE_ITEM: NavEntry = { href: "/app/perfil", label: "Perfil y cuenta", shortLabel: "Perfil", icon: UserRoundIcon }
const MOBILE_ITEMS = [...NAV_ITEMS, PROFILE_ITEM]

/** Páginas públicas con las cifras oficiales; salen de la plataforma. */
const RESOURCE_ITEMS = [
  { href: "/sueldos", label: "Sueldos INE", icon: ChartColumnIcon },
  { href: "/guias", label: "Guías laborales", icon: BookOpenIcon },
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

/** Logotipo de la marca: «Mi» + «Apoyo» en tinta, igual que en la web pública. Plegado queda solo la tinta. */
function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className="ink inline-flex h-6 items-center text-[0.8125rem] font-semibold tracking-tight">Mi</span>
    )
  }
  return (
    <span className={cn("whitespace-nowrap text-[1.0625rem] font-semibold tracking-tight text-foreground", className)}>
      Mi<span className="ink ml-px">Apoyo</span>
    </span>
  )
}

function Avatar({ initial, className }: { initial: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background",
        className,
      )}
    >
      {initial}
    </span>
  )
}

/**
 * Botón redondo del riel de escritorio: blanco con borde fino; el activo se rellena en tinta.
 * Al pasar el cursor aparece su nombre en una etiqueta a la derecha.
 */
function RailButton({
  href,
  label,
  icon: Icon,
  active = false,
  dot = false,
}: {
  href: string
  label: string
  icon: typeof LayoutDashboardIcon
  active?: boolean
  dot?: boolean
}) {
  return (
    <li className="group/rail relative">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        className={cn(
          "relative grid size-11 place-items-center rounded-full transition-[background-color,color,box-shadow,transform] duration-200 active:scale-95",
          active
            ? "bg-[var(--app-ink)] text-white shadow-[0_8px_18px_-8px_rgb(14_29_27/0.7)]"
            : "bg-white/70 text-foreground/70 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] hover:bg-white hover:text-foreground",
        )}
      >
        <Icon className="size-[1.125rem]" strokeWidth={active ? 2 : 1.7} aria-hidden="true" />
        {dot && (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 size-2 rounded-full bg-[#ef3e56] ring-2 ring-[var(--app-frame)]"
          />
        )}
      </Link>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-[calc(100%+0.625rem)] z-50 -translate-x-1 -translate-y-1/2 rounded-full bg-[var(--app-ink)] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-[opacity,translate] duration-150 group-hover/rail:translate-x-0 group-hover/rail:opacity-100"
      >
        {label}
      </span>
    </li>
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
  const pathname = usePathname() || "/app"
  const activeMobileIndex = MOBILE_ITEMS.findIndex((item) => isItemActive(pathname, item))
  const navCompact = useCompactOnScroll(pathname)
  const router = useRouter()
  const { ready, profile } = useProfile()
  const platform = usePlatformStore()
  const { catalog } = useCatalog()

  const guestAllowed = isGuestAllowedPath(pathname)

  useEffect(() => {
    hydratePlatformForUser(profile?.id, profile?.email)
  }, [profile?.id, profile?.email])

  useEffect(() => {
    if (ready && !profile && !guestAllowed) {
      router.replace(`/ingresar?seguir=${encodeURIComponent(pathname)}`)
    }
  }, [ready, profile, guestAllowed, pathname, router])

  if (ready && !profile && !guestAllowed) {
    return (
      <div data-app-workspace className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#f7f7f7] px-4 text-center">
        <BrandMark />
        <p className="text-sm font-medium">Ingresa a tu cuenta para usar tu espacio de trabajo en MiApoyo.</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button asChild size="sm" className="min-h-10 rounded-lg px-4">
            <Link href={`/ingresar?seguir=${encodeURIComponent(pathname)}`}>Iniciar sesión</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="min-h-10 rounded-lg bg-background px-4">
            <Link href={`/registro?seguir=${encodeURIComponent(pathname)}`}>Crear cuenta gratis</Link>
          </Button>
        </div>
      </div>
    )
  }

  const inAssistant = pathname.startsWith("/app/asistente")
  const isGuest = ready && !profile
  const guestAuthQuery = `?seguir=${encodeURIComponent(pathname)}`
  const guestBanner = isGuest ? (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] bg-[#FAFAFA] px-4 py-2 text-xs text-muted-foreground sm:px-6",
        !inAssistant && "lg:mx-10 lg:mt-1 lg:mb-2 lg:rounded-full lg:border-0 lg:bg-white lg:py-1.5 lg:pr-1.5 lg:pl-5",
      )}
    >
      <p className="min-w-0 basis-full pr-24 sm:basis-auto sm:flex-1 lg:pr-0">
        Estás usando MiApoyo sin cuenta. Tus datos se guardan solo en este navegador.
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`/registro${guestAuthQuery}`}
          className={cn(
            "inline-flex min-h-8 items-center rounded-md bg-foreground px-2.5 font-medium text-background transition-colors hover:bg-foreground/85",
            !inAssistant && "lg:rounded-full lg:bg-[var(--app-ink)] lg:px-3.5",
          )}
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
  const radarSnapshot =
    ready && catalog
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

  // Mientras se lee la sesión, el contenido muestra filas de carga dentro del marco: el menú ya está.
  const content = ready ? (
    children
  ) : (
    <div className="p-4 sm:p-6 lg:p-10">
      <LoadingRows rows={4} label="Abriendo tu espacio de trabajo" />
    </div>
  )

  if (pathname === "/app/cv/editor") {
    return (
      <div data-app-workspace className="flex min-h-dvh flex-col bg-background">
        {guestBanner}
        {content}
      </div>
    )
  }

  const userInitial = profile
    ? (profile.name?.trim()?.[0] || profile.email?.trim()?.[0] || "M").toUpperCase()
    : "?"
  const levelsDone = completedLevelsCount(profile)
  const profileActive = isItemActive(pathname, PROFILE_ITEM)

  const scrollArea = (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-clip lg:pb-0 [scrollbar-width:thin]",
        // El asistente maneja su propio espacio bajo el cuadro de texto; el resto deja libre la cápsula.
        !inAssistant && "pb-[calc(5.5rem+env(safe-area-inset-bottom))]",
      )}
    >
      {content}
    </div>
  )

  return (
    <div
      data-app-workspace
      className={cn(
        "flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:flex-row lg:overflow-hidden",
        !inAssistant && "lg:bg-[var(--app-frame)]",
      )}
    >
      {/* En móvil no hay barra superior: solo el acceso al perfil, flotante y en vidrio sobre el contenido */}
      <div className="pointer-events-none fixed top-0 right-0 z-30 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
        {profile ? (
          <Link
            href="/app/perfil"
            aria-label={`Mi perfil y cuenta, perfil ${levelsDone} de 4`}
            aria-current={pathname.startsWith("/app/perfil") ? "page" : undefined}
            className="glass glass-dense pointer-events-auto relative inline-flex size-11 items-center justify-center rounded-full text-foreground"
          >
            <UserRoundIcon className="size-5" aria-hidden="true" />
            {levelsDone < 4 && (
              <span
                aria-hidden="true"
                title="Perfil incompleto"
                className="absolute top-0 right-0 size-3 rounded-full border-2 border-white bg-brand"
              />
            )}
          </Link>
        ) : ready ? (
          <Link
            href={`/ingresar${guestAuthQuery}`}
            className="glass glass-dense pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-foreground"
          >
            <UserRoundIcon className="size-4" aria-hidden="true" />
            Ingresar
          </Link>
        ) : (
          <span className="glass inline-flex size-11 rounded-full" aria-hidden="true" />
        )}
      </div>

      {inAssistant ? (
        // El asistente conserva su diseño de siempre: barra lateral gris angosta y el chat a pantalla completa.
        <>
          <ClassicSidebar
            pathname={pathname}
            ready={ready}
            profile={profile}
            radar={effectiveRadar}
            cargos={cargos}
            regions={regions}
            badge={trackedCount > 0 ? trackedCount : activeCount}
            userInitial={userInitial}
            levelsDone={levelsDone}
            guestAuthQuery={guestAuthQuery}
          />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
            {guestBanner}
            {scrollArea}
          </div>
        </>
      ) : (
        /* Marco de la plataforma: en escritorio, una tarjeta clara de esquinas amplias sobre un fondo de color suave */
        <div data-app-frame className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="hidden h-[5.25rem] shrink-0 items-center gap-4 pr-6 pl-8 lg:flex">
            <Link href="/" aria-label="MiApoyo, ir al inicio" className="inline-flex min-h-10 items-center rounded-md">
              <BrandMark className="text-[1.375rem]" />
            </Link>
            <div className="flex-1" />
            {ready ? (
              <ObjectiveSwitcher
                profile={profile}
                radar={effectiveRadar}
                cargos={cargos}
                regions={regions}
                collapsed={false}
                variant="pill"
              />
            ) : (
              <span className="h-11 w-56 animate-pulse rounded-full bg-black/[0.05] motion-reduce:animate-none" aria-hidden="true" />
            )}
            {ready ? (
              <Link
                href={profile ? "/app/perfil" : `/registro${guestAuthQuery}`}
                aria-current={profileActive ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 max-w-[15rem] items-center gap-2.5 rounded-full py-1 pr-4 pl-1 text-sm transition-colors",
                  profileActive
                    ? "bg-[var(--app-ink)] text-white"
                    : "bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] hover:bg-white/80",
                )}
              >
                <Avatar initial={userInitial} className={cn("size-9", profileActive && "bg-white text-[var(--app-ink)]")} />
                <span className="truncate font-medium">
                  {profile ? profile.name?.split(/\s+/)[0] || profile.email || "Mi cuenta" : "Crear cuenta gratis"}
                </span>
                {profile && levelsDone < 4 && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-0.5 text-[0.6875rem] tabular-nums",
                      profileActive ? "bg-white/15" : "bg-black/[0.05] text-muted-foreground",
                    )}
                  >
                    {levelsDone}/4
                  </span>
                )}
              </Link>
            ) : (
              <span className="size-11 animate-pulse rounded-full bg-black/[0.05] motion-reduce:animate-none" aria-hidden="true" />
            )}
          </header>

          <div className="flex min-h-0 flex-1">
            <nav aria-label="Secciones de la plataforma" className="relative z-20 hidden w-[5.75rem] shrink-0 flex-col items-center pt-2 pb-6 lg:flex">
              <ul className="flex flex-col items-center gap-2.5">
                {NAV_ITEMS.map((item) => (
                  <RailButton
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={isItemActive(pathname, item)}
                    dot={item.href === "/app/empleos" && activeCount > 0 && !isItemActive(pathname, item)}
                  />
                ))}
              </ul>
              <span className="my-3 h-px w-6 bg-black/10" aria-hidden="true" />
              <ul className="flex flex-col items-center gap-2.5">
                {RESOURCE_ITEMS.map((item) => (
                  <RailButton key={item.href} href={item.href} label={`${item.label} ↗`} icon={item.icon} />
                ))}
              </ul>
              <div className="flex-1" />
              <ul className="flex flex-col items-center">
                <RailButton
                  href={profile ? "/app/perfil" : `/ingresar${guestAuthQuery}`}
                  label={profile ? "Perfil y cuenta" : "Ingresar"}
                  icon={SettingsIcon}
                  active={profileActive}
                  dot={Boolean(profile) && levelsDone < 4 && !profileActive}
                />
              </ul>
            </nav>

            <main data-app-sheet className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              {guestBanner}
              {scrollArea}
            </main>
          </div>
        </div>
      )}

      {/* Navegación inferior en móvil y tablet: cápsula flotante de vidrio; la pastilla de tinta se desliza al destino activo.
          En el chat no aparece: el campo de texto ocupa ese espacio y se vuelve con la flecha de la barra superior. */}
      {!inAssistant && (
        <nav
          aria-label="Navegación móvil de tu plataforma"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden"
        >
          <ul
            className={cn(
              "glass glass-dense pointer-events-auto relative grid w-full grid-cols-5 rounded-full transition-[max-width,padding] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              navCompact ? "max-w-[15.5rem] p-0.5" : "max-w-md p-1",
            )}
            style={{ boxShadow: "inset 0 1px 0 var(--glass-highlight), 0 18px 40px -14px rgb(0 0 0 / 0.35), 0 2px 6px -2px rgb(0 0 0 / 0.12)" }}
            data-compact={navCompact ? "" : undefined}
          >
            {activeMobileIndex >= 0 && (
              <li
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute rounded-full bg-foreground shadow-[0_6px_16px_-6px_rgb(0_0_0/0.5)] transition-[transform,inset,width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  navCompact ? "inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/5)]" : "inset-y-1 left-1 w-[calc((100%-0.5rem)/5)]",
                )}
                style={{ transform: `translateX(${activeMobileIndex * 100}%)` }}
              />
            )}
            {MOBILE_ITEMS.map((item) => {
              const active = isItemActive(pathname, item)
              const Icon = item.icon
              return (
                <li key={item.href} className="relative">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-full px-1 text-[0.6875rem] transition-[color,min-height,gap] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                      navCompact ? "min-h-10 gap-0" : "min-h-11 gap-0.5",
                      active ? "font-semibold text-background" : "text-foreground/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-[1.125rem]" aria-hidden="true" />
                    <span
                      className={cn(
                        "max-w-full truncate leading-none transition-[max-height,opacity] duration-300 motion-reduce:transition-none",
                        navCompact ? "max-h-0 opacity-0" : "max-h-4 opacity-100",
                      )}
                    >
                      {item.shortLabel}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
    </div>
  )
}

/** Barra lateral gris del diseño anterior; se mantiene solo en el asistente. */
function ClassicSidebar({
  pathname,
  ready,
  profile,
  radar,
  cargos,
  regions,
  badge,
  userInitial,
  levelsDone,
  guestAuthQuery,
}: {
  pathname: string
  ready: boolean
  profile: LocalProfile | null
  radar: RadarPreferences
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
  badge: number
  userInitial: string
  levelsDone: number
  guestAuthQuery: string
}) {
  const sidebarId = useId()
  const [collapsed, setCollapsed] = useState(false)
  const toggleLabel = collapsed ? "Expandir barra lateral" : "Plegar barra lateral"
  const profileActive = isItemActive(pathname, PROFILE_ITEM)

  return (
    <aside
      id={sidebarId}
      aria-label="Navegación de tu plataforma"
      className={cn(
        "hidden shrink-0 select-none flex-col overflow-x-hidden border-r border-black/[0.07] bg-[#f7f7f7] lg:flex lg:h-dvh motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0.75,0.25,1)]",
        collapsed ? "w-14" : "w-[13.5rem]",
      )}
    >
      <div className={cn("flex h-14 shrink-0 items-center", collapsed ? "justify-center" : "justify-between pr-2 pl-4")}>
        {!collapsed && (
          <Link href="/" aria-label="MiApoyo, ir al inicio" className="inline-flex min-h-9 items-center rounded-md">
            <BrandMark />
          </Link>
        )}
        <button
          type="button"
          aria-controls={sidebarId}
          aria-expanded={!collapsed}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex size-8 items-center justify-center rounded-md text-foreground/55 transition-colors hover:bg-black/[0.05] hover:text-foreground"
        >
          <PanelLeftIcon className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2 [scrollbar-width:thin]">
        <div className={cn("pt-1 pb-4", !collapsed && "px-0.5")}>
          {ready ? (
            <ObjectiveSwitcher profile={profile} radar={radar} cargos={cargos} regions={regions} collapsed={collapsed} />
          ) : (
            <div
              className={cn("animate-pulse rounded-xl bg-black/[0.05] motion-reduce:animate-none", collapsed ? "mx-auto size-10" : "h-[3.25rem]")}
              aria-hidden="true"
            />
          )}
        </div>
        <nav aria-label="Secciones de la plataforma">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const active = isItemActive(pathname, item)
              const Icon = item.icon
              const count = item.href === "/app/empleos" ? badge : 0
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[0.8125rem] transition-colors",
                      collapsed && "mx-auto size-9 justify-center px-0",
                      active
                        ? "bg-white font-medium text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.05)]"
                        : "text-foreground/65 hover:bg-black/[0.045] hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                    {collapsed ? (
                      <span className="sr-only">{item.label}</span>
                    ) : (
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    )}
                    {count > 0 && !collapsed && (
                      <span className="text-[0.6875rem] text-muted-foreground tabular-nums">{count}</span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {!collapsed && (
          <div className="mt-6">
            <p className="px-2.5 pb-1.5 text-[0.6875rem] font-medium text-muted-foreground">Datos públicos</p>
            <ul className="space-y-0.5">
              {RESOURCE_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[0.8125rem] text-foreground/65 transition-colors hover:bg-black/[0.045] hover:text-foreground"
                    >
                      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      <ArrowUpRightIcon
                        className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="flex-1" />

        {/* Cuenta: lleva al perfil y muestra cuánto falta para completarlo */}
        {!ready ? (
          <div className="h-11 animate-pulse rounded-lg bg-black/[0.05] motion-reduce:animate-none" aria-hidden="true" />
        ) : collapsed ? (
          <Link
            href={profile ? "/app/perfil" : `/ingresar${guestAuthQuery}`}
            title={profile ? `${profile.email ?? "Mi perfil"} · Perfil ${levelsDone}/4` : "Modo invitado · Ingresar"}
            aria-label={profile ? "Perfil y cuenta" : "Modo invitado, ingresar"}
            aria-current={profileActive ? "page" : undefined}
            className="mx-auto flex size-9 items-center justify-center rounded-full"
          >
            <Avatar
              initial={userInitial}
              className={cn("size-7", profileActive && "ring-2 ring-foreground ring-offset-2 ring-offset-[#f7f7f7]")}
            />
          </Link>
        ) : (
          <Link
            href={profile ? "/app/perfil" : `/ingresar${guestAuthQuery}`}
            aria-current={profileActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors",
              profileActive
                ? "bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.05)]"
                : "hover:bg-black/[0.045]",
            )}
          >
            <Avatar initial={userInitial} className="size-7" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.8125rem] font-medium text-foreground">
                {profile ? profile.name || "Perfil y cuenta" : "Modo invitado"}
              </span>
              <span className="block truncate text-[0.6875rem] text-muted-foreground">
                {profile ? (levelsDone < 4 ? `Perfil ${levelsDone} de 4 · completar` : profile.email) : "Crear cuenta gratis"}
              </span>
            </span>
          </Link>
        )}
      </div>
    </aside>
  )
}

/**
 * Cápsula de navegación móvil: se achica (solo iconos) al bajar y vuelve a su tamaño al subir,
 * al llegar arriba o al cambiar de página. Escucha el scroll de la página y de cualquier panel interno.
 */
function useCompactOnScroll(pathname: string) {
  const [compact, setCompact] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setCompact(false)
  }

  useEffect(() => {
    const lastY = new WeakMap<EventTarget, number>([[window, window.scrollY]])
    let frame = 0
    function onScroll(event: Event) {
      const target = event.target === document ? window : event.target
      if (!target) return
      const y = target === window ? window.scrollY : (target as HTMLElement).scrollTop
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const prev = lastY.get(target) ?? y
        lastY.set(target, y)
        if (y < 48) setCompact(false)
        else if (y - prev > 6) setCompact(true)
        else if (prev - y > 6) setCompact(false)
      })
    }
    window.addEventListener("scroll", onScroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll, { capture: true })
    }
  }, [])

  return compact
}
