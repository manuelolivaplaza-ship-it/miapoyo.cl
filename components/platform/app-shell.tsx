"use client"

import {
  BookOpenIcon,
  BriefcaseBusinessIcon,
  ChartColumnIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MessagesSquareIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { completedLevelsCount } from "@/lib/account/levels"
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
import { ObjectiveSwitcher } from "./objective-switcher"
import { PlatformRadarContext, type PlatformRadar } from "./radar-context"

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

/** Logotipo de la marca, igual que en la web pública. Plegado queda el isotipo compacto. */
function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-foreground text-[0.9375rem] font-semibold tracking-tight text-background">
        m
      </span>
    )
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/marca/logo-miapoyo.png"
        alt="MiApoyo"
        width={640}
        height={152}
        className={cn("h-5 w-auto select-none object-contain dark:invert", className)}
      />
    </>
  )
}

/**
 * Controles de escritorio que flotan en la esquina superior derecha de la página y se desplazan con ella.
 * Publica su ancho en `--app-topbar-w` para que la cabecera de cada sección no quede debajo.
 */
function FloatingTopBar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    const frame = el?.closest<HTMLElement>("[data-app-frame]")
    if (!el || !frame) return
    const publish = () => frame.style.setProperty("--app-topbar-w", `${Math.ceil(el.getBoundingClientRect().width)}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => {
      observer.disconnect()
      frame.style.removeProperty("--app-topbar-w")
    }
  }, [])

  return (
    <div ref={ref} className="absolute top-3 right-5 z-30 hidden items-center gap-2.5 lg:flex">
      {children}
    </div>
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
        "lg:hidden",
        // En el editor de CV el teléfono necesita la pantalla: su barra ya ofrece «Ingresar» y el candado de datos.
        pathname.startsWith("/app/cv/editor") && "max-md:hidden",
      )}
    >
      <p className="min-w-0 basis-full pr-24 sm:basis-auto sm:flex-1 lg:pr-0">
        <span className="md:hidden">Sin cuenta: tus datos quedan solo en este navegador.</span>
        <span className="max-md:hidden">Estás usando MiApoyo sin cuenta. Tus datos se guardan solo en este navegador.</span>
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`/registro${guestAuthQuery}`}
          className={cn(
            "inline-flex min-h-8 items-center rounded-md bg-foreground px-2.5 font-medium text-background transition-colors hover:bg-foreground/85 max-md:min-h-10 max-md:rounded-full max-md:px-4",
            "lg:rounded-full lg:bg-[var(--app-ink)] lg:px-3.5",
          )}
        >
          <span className="md:hidden">Crear cuenta gratis</span>
          <span className="max-md:hidden">Crear cuenta gratis para sincronizar</span>
        </Link>
        <Link
          href={`/ingresar${guestAuthQuery}`}
          className="inline-flex min-h-8 items-center rounded-md px-2 font-medium text-foreground underline underline-offset-4 hover:no-underline max-md:min-h-10 max-md:px-3"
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

  // Mientras se lee la sesión, el contenido muestra filas de carga dentro del marco: el menú ya está.
  // El radar ya calculado queda disponible para el asistente («Mis mejores ofertas»).
  const platformRadar: PlatformRadar = {
    ready: radarSnapshot !== null,
    matches: radarSnapshot?.unreviewed ?? [],
    reviewed: radarSnapshot?.allMatches.length ?? 0,
  }

  const content = ready ? (
    <PlatformRadarContext.Provider value={platformRadar}>{children}</PlatformRadarContext.Provider>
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

  // Escritorio: el selector de búsqueda y la cuenta flotan sobre la esquina del contenido, sin franja propia.
  const topControls = (
    <FloatingTopBar>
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
      {ready && !profile ? (
        // Invitado: entrar o crear cuenta, sin franja propia.
        <div
          title="Sin cuenta, tus datos quedan en este navegador"
          className="inline-flex h-11 items-center gap-1 rounded-full bg-white p-1 text-sm shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
        >
          <Link
            href={`/ingresar${guestAuthQuery}`}
            className="inline-flex h-9 items-center rounded-full px-3 font-medium text-foreground hover:bg-black/[0.04]"
          >
            Ingresar
          </Link>
          <Link
            href={`/registro${guestAuthQuery}`}
            className="inline-flex h-9 items-center rounded-full bg-[var(--app-ink)] px-4 font-medium text-white transition-opacity hover:opacity-90"
          >
            Crear cuenta gratis
          </Link>
        </div>
      ) : ready ? (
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
    </FloatingTopBar>
  )

  const scrollArea = (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-clip lg:pb-0 [scrollbar-width:thin]",
        // El asistente maneja su propio espacio bajo el cuadro de texto; el resto deja libre la cápsula.
        !inAssistant && "pb-[calc(5.5rem+env(safe-area-inset-bottom))]",
      )}
    >
      {!inAssistant && topControls}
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
      <div className={cn("pointer-events-none fixed top-0 right-0 z-30 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden", inAssistant && "hidden")}>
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
        // El asistente es un espacio propio: sin el menú de secciones; su barra lateral trae volver, nueva conversación y herramientas.
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">{scrollArea}</div>
      ) : (
        /* Marco de la plataforma en escritorio: riel de iconos con el logo y la página a todo el alto */
        <div data-app-frame className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <nav aria-label="Secciones de la plataforma" className="relative z-20 hidden w-[5.25rem] shrink-0 flex-col items-center pt-4 pb-5 lg:flex">
              <Link href="/" aria-label="MiApoyo, ir al inicio" className="mb-6 inline-flex min-h-10 items-center justify-center rounded-md px-2">
                <BrandMark className="h-auto w-16" />
              </Link>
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
              "glass glass-dense pointer-events-auto relative grid grid-cols-5 rounded-full transition-[width,padding] duration-[220ms] ease-[cubic-bezier(0.2,0.9,0.25,1)] motion-reduce:transition-none",
              // Ancho real (no max-width): la animación se ve desde el primer cuadro en cualquier pantalla.
              navCompact ? "w-[15.5rem] p-0.5" : "w-[min(28rem,100%)] p-1",
            )}
            style={{ boxShadow: "inset 0 1px 0 var(--glass-highlight), 0 18px 40px -14px rgb(0 0 0 / 0.35), 0 2px 6px -2px rgb(0 0 0 / 0.12)" }}
            data-compact={navCompact ? "" : undefined}
          >
            {activeMobileIndex >= 0 && (
              <li
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute rounded-full bg-foreground shadow-[0_6px_16px_-6px_rgb(0_0_0/0.5)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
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
                      "flex flex-col items-center justify-center rounded-full px-1 text-[0.6875rem] transition-[color,min-height,gap] duration-[220ms] ease-[cubic-bezier(0.2,0.9,0.25,1)] motion-reduce:transition-none",
                      navCompact ? "min-h-10 gap-0" : "min-h-11 gap-0.5",
                      active ? "font-semibold text-background" : "text-foreground/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-[1.125rem]" aria-hidden="true" />
                    <span
                      className={cn(
                        "max-w-full truncate leading-none transition-[max-height,opacity] ease-[cubic-bezier(0.2,0.9,0.25,1)] motion-reduce:transition-none",
                        navCompact ? "max-h-0 opacity-0 duration-[120ms]" : "max-h-4 opacity-100 duration-[220ms]",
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
    // Por cada elemento que se desplaza: última posición y recorrido acumulado en la dirección actual.
    // Se achica tras bajar 12 px seguidos y vuelve tras subir 12 px, a cualquier velocidad de scroll.
    const state = new WeakMap<EventTarget, { y: number; run: number }>()
    function onScroll(event: Event) {
      const target = event.target === document ? window : event.target
      if (!target) return
      const el = target === window ? null : (target as HTMLElement)
      // Los carruseles horizontales no cuentan.
      if (el && el.scrollHeight <= el.clientHeight) return
      const y = el ? el.scrollTop : window.scrollY
      const prev = state.get(target) ?? { y, run: 0 }
      const delta = y - prev.y
      const run = delta === 0 ? prev.run : Math.sign(delta) === Math.sign(prev.run) ? prev.run + delta : delta
      state.set(target, { y, run })
      if (y < 48) setCompact(false)
      else if (run > 12) setCompact(true)
      else if (run < -12) setCompact(false)
    }
    window.addEventListener("scroll", onScroll, { capture: true, passive: true })
    return () => window.removeEventListener("scroll", onScroll, { capture: true })
  }, [])

  return compact
}
