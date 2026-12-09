"use client"

import { ChevronsUpDownIcon, LoaderCircleIcon, TargetIcon } from "lucide-react"
import Link from "next/link"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { updateAccountProfile } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import type { CargoRefOption, RegionRefOption } from "@/lib/jobs/radar"
import { defaultRadarPreferences, type RadarPreferences } from "@/lib/platform/types"
import { cn } from "@/lib/utils"
import { CargoSearchSelect, RegionSearchSelect } from "./rich-pickers"

const MODES: Array<{ value: RadarPreferences["locationMode"]; label: string }> = [
  { value: "local", label: "En mi región" },
  { value: "ambas", label: "Región o remoto" },
  { value: "remoto", label: "Solo remoto" },
]

/**
 * Lo que la persona busca (cargo, región y modalidad), como el selector de proyecto de un panel de trabajo.
 * Vive arriba de la barra lateral y abre un panel de vidrio sobre el contenido para cambiarlo sin salir de la página.
 */
export function ObjectiveSwitcher({
  profile,
  radar,
  cargos,
  regions,
  collapsed,
  variant = "sidebar",
}: {
  profile: LocalProfile | null
  radar: RadarPreferences
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
  collapsed: boolean
  /** «pill»: cápsula de la barra superior de la plataforma; «sidebar»: tarjeta de la barra lateral. */
  variant?: "sidebar" | "pill"
}) {
  const [open, setOpen] = useState(false)
  const [cargoSlug, setCargoSlug] = useState("")
  const [region, setRegion] = useState("")
  const [mode, setMode] = useState<RadarPreferences["locationMode"]>("ambas")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const role = radar.roles[0]
  const regionName = radar.region ? (regions.find((r) => r.slug === radar.region)?.name ?? radar.region) : "Todo Chile"
  const place = radar.locationMode === "remoto" ? "Solo remoto" : radar.locationMode === "ambas" ? `${regionName} + remoto` : regionName

  function currentCargoSlug() {
    const byName = role ? cargos.find((c) => c.name.toLowerCase() === role.toLowerCase()) : undefined
    return byName?.slug ?? profile?.cargo ?? ""
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setCargoSlug(currentCargoSlug())
      setRegion(radar.region || profile?.region || "")
      setMode(radar.locationMode)
      setError(null)
    }
    setOpen(next)
  }

  async function save() {
    const cargo = cargos.find((c) => c.slug === cargoSlug)
    if (!cargo) {
      setError("Elige el cargo que buscas.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const base = { ...defaultRadarPreferences(), ...(profile?.radar ?? radar) }
      const roles = [cargo.name, ...base.roles.filter((r) => r.toLowerCase() !== cargo.name.toLowerCase())].slice(0, 6)
      await updateAccountProfile({
        cargo: cargo.slug,
        ...(region ? { region } : {}),
        radar: { ...base, roles, region, locationMode: mode },
        onboardingCompleted: true,
      })
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el cambio.")
    } finally {
      setSaving(false)
    }
  }

  const trigger = variant === "pill" ? (
    <button
      type="button"
      aria-label={`Lo que buscas: ${role ?? "sin cargo definido"}, ${place}. Cambiar`}
      className="inline-flex h-11 max-w-[24rem] lg:max-w-[17rem] 2xl:max-w-[24rem] items-center gap-2.5 rounded-full bg-white py-1 pr-3.5 pl-1 text-left text-sm text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] transition-colors hover:bg-white/80 data-[state=open]:bg-[var(--app-ink)] data-[state=open]:text-white"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--app-ink)] text-white">
        <TargetIcon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 truncate font-medium">{role ?? "Define tu búsqueda"}</span>
      <span className="hidden min-w-0 truncate text-xs opacity-60 2xl:inline">· {place}</span>
      <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
    </button>
  ) : (
    <button
      type="button"
      aria-label={`Lo que buscas: ${role ?? "sin cargo definido"}, ${place}. Cambiar`}
      title={collapsed ? `${role ?? "Definir cargo"} · ${place}` : undefined}
      className={cn(
        "glass glass-dense flex items-center text-left transition-transform active:scale-[0.98] data-[state=open]:ring-2 data-[state=open]:ring-black/10",
        collapsed ? "mx-auto size-10 justify-center rounded-xl" : "w-full gap-2.5 rounded-xl py-2 pr-2 pl-2",
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-foreground text-background">
        <TargetIcon className="size-3.5" aria-hidden="true" />
      </span>
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.8125rem] leading-tight font-semibold text-foreground">
              {role ?? "Define tu búsqueda"}
            </span>
            <span className="mt-0.5 block truncate text-[0.6875rem] leading-tight text-muted-foreground">{place}</span>
          </span>
          <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </>
      )}
    </button>
  )

  // Sin cuenta no hay dónde guardar: lleva a las preferencias del radar, que funcionan en este navegador.
  if (!profile) {
    return (
      <Link href="/app/empleos?vista=preferencias" className="block">
        {trigger}
      </Link>
    )
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={variant === "pill" ? "bottom" : "right"}
          align={variant === "pill" ? "end" : "start"}
          sideOffset={variant === "pill" ? 10 : 14}
          collisionPadding={12}
          className="glass z-50 w-[21rem] rounded-[1.25rem] p-4 text-foreground [--glass-bg:rgb(255_255_255/0.78)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <p className="text-sm font-semibold">Lo que buscas</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Tu radar, el resumen y el asistente se ajustan a esto.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="objetivo-cargo" className="mb-1.5 block text-xs font-medium">
                Cargo
              </label>
              <CargoSearchSelect id="objetivo-cargo" value={cargoSlug} onChange={setCargoSlug} cargos={cargos} />
            </div>

            <fieldset>
              <legend className="mb-1.5 text-xs font-medium">Dónde</legend>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/[0.05] p-0.5">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={mode === m.value}
                    onClick={() => setMode(m.value)}
                    className={cn(
                      "min-h-8 rounded-md px-1 text-[0.6875rem] font-medium transition-colors",
                      mode === m.value
                        ? "bg-white text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.08)]"
                        : "text-foreground/60 hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {mode !== "remoto" && (
              <div>
                <label htmlFor="objetivo-region" className="mb-1.5 block text-xs font-medium">
                  Región
                </label>
                <RegionSearchSelect id="objetivo-region" value={region} onChange={setRegion} regions={regions} />
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.07] pt-3.5">
            <Link
              href="/app/empleos?vista=preferencias"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-foreground/70 underline-offset-4 hover:text-foreground hover:underline"
            >
              Más preferencias
            </Link>
            <Button type="button" size="sm" onClick={() => void save()} disabled={saving} className="h-9 rounded-lg bg-brand px-4 text-white hover:bg-brand/90">
              {saving && <LoaderCircleIcon className="animate-spin" aria-hidden="true" />}
              Guardar
            </Button>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
