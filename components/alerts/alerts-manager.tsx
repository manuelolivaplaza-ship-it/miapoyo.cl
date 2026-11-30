"use client"

import { useSearchParams } from "next/navigation"
import { useId, useState } from "react"
import { EmptyState, LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { localAlertStore, newId } from "@/lib/alerts/store"
import {
  channelLabels,
  CHANNELS,
  ENABLED_CHANNELS,
  frequencyLabels,
  FREQUENCIES,
  MAX_CARGOS_PER_ALERT,
  type AlertFrequency,
  type JobAlert,
} from "@/lib/alerts/types"
import { useAlerts, useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { normalizeText } from "@/lib/jobs/match"
import { modalityLabels, scheduleLabels, type Modality, type Schedule } from "@/lib/jobs/types"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "./confirm-dialog"
import { LoginRequired } from "./login-required"
import { PushComingSoon } from "./push-coming-soon"
import { alertDetails, alertEventParams, alertTitle } from "./summary"
import type { CargoOption, RegionOption } from "./types"

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

export function AlertsManager({ cargos, regions }: { cargos: CargoOption[]; regions: RegionOption[] }) {
  const { ready, profile } = useProfile()
  if (!ready) return <LoadingRows rows={3} label="Cargando alertas" />
  if (!profile) return <LoginRequired what="guardar tus alertas" />
  return <Manager cargos={cargos} regions={regions} />
}

function Manager({ cargos, regions }: { cargos: CargoOption[]; regions: RegionOption[] }) {
  const searchParams = useSearchParams()
  const formId = useId()
  const { alerts } = useAlerts()

  const initialCargo = searchParams.get("cargo")
  const initialRegion = searchParams.get("region")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<string[]>(() =>
    initialCargo && cargos.some((c) => c.slug === initialCargo) ? [initialCargo] : [],
  )
  const [selRegions, setSelRegions] = useState<string[]>(() =>
    initialRegion && regions.some((r) => r.slug === initialRegion) ? [initialRegion] : [],
  )
  const [modalities, setModalities] = useState<Modality[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [minSalary, setMinSalary] = useState("")
  const [frequency, setFrequency] = useState<AlertFrequency>("diaria")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<JobAlert | null>(null)

  const query = normalizeText(search)
  const visibleCargos = query
    ? cargos.filter((c) => normalizeText([c.name, ...c.synonyms].join(" ")).includes(query))
    : cargos
  const atMax = selected.length >= MAX_CARGOS_PER_ALERT

  function reset() {
    setEditingId(null)
    setSearch("")
    setSelected([])
    setSelRegions([])
    setModalities([])
    setSchedules([])
    setMinSalary("")
    setFrequency("diaria")
    setError(null)
  }

  function edit(alert: JobAlert) {
    setEditingId(alert.id)
    setSelected(alert.cargos)
    setSelRegions(alert.regions)
    setModalities(alert.modalities)
    setSchedules(alert.schedules)
    setMinSalary(alert.minSalary ? String(alert.minSalary) : "")
    setFrequency(alert.frequency)
    setError(null)
    setNotice(null)
    document.getElementById(`${formId}-form`)?.scrollIntoView({ block: "start" })
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selected.length === 0) {
      setError("Elige al menos un cargo.")
      return
    }
    const salary = minSalary.trim() === "" ? undefined : Number(minSalary.replace(/[.\s]/g, ""))
    if (salary !== undefined && (!Number.isInteger(salary) || salary <= 0)) {
      setError("El sueldo mínimo debe ser un número en pesos, por ejemplo 800000.")
      return
    }
    const now = new Date().toISOString()
    const previous = alerts.find((a) => a.id === editingId)
    const alert: JobAlert = {
      id: previous?.id ?? newId(),
      cargos: selected,
      regions: selRegions,
      modalities,
      schedules,
      ...(salary ? { minSalary: salary } : {}),
      frequency,
      channel: "app",
      active: previous?.active ?? true,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    }
    try {
      await localAlertStore.save(alert)
    } catch {
      setError("Tu navegador no nos deja guardar datos (¿modo privado?). Prueba en una ventana normal.")
      return
    }
    track(previous ? "alert_update" : "alert_create", alertEventParams(alert))
    setNotice(
      previous
        ? "Alerta actualizada."
        : "Preferencia guardada. Los avisos nuevos se configuran desde Mis ofertas.",
    )
    reset()
  }

  async function confirmDelete() {
    if (!toDelete) return
    await localAlertStore.delete(toDelete.id)
    track("alert_delete", alertEventParams(toDelete))
    if (editingId === toDelete.id) reset()
    setNotice("Alerta eliminada.")
    setToDelete(null)
  }

  async function setActive(alert: JobAlert, active: boolean) {
    try {
      await localAlertStore.save({ ...alert, active, updatedAt: new Date().toISOString() })
      track("alert_update", alertEventParams(alert))
    } catch {
      setError("No pudimos guardar el cambio.")
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <section aria-labelledby={`${formId}-title`} id={`${formId}-form`} className="min-w-0 scroll-mt-24 rounded-xl border p-5 sm:p-6">
        <h2 id={`${formId}-title`} className="text-lg font-semibold">
          {editingId ? "Editar alerta" : "Nueva alerta"}
        </h2>
        <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-6">
          <fieldset className="grid gap-3">
            <legend className="text-sm font-medium">
              Cargos <span className="font-normal text-muted-foreground">(hasta {MAX_CARGOS_PER_ALERT})</span>
            </legend>
            <div className="grid gap-2">
              <Label htmlFor={`${formId}-search`}>Buscar un cargo</Label>
              <Input
                id={`${formId}-search`}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ej: enfermero, analista, vendedor"
                autoComplete="off"
              />
            </div>
            {selected.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Cargos elegidos">
                {selected.map((slug) => (
                  <li key={slug}>
                    <button
                      type="button"
                      onClick={() => setSelected((p) => p.filter((s) => s !== slug))}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-muted px-2.5 text-sm"
                      aria-label={`Quitar ${cargos.find((c) => c.slug === slug)?.name ?? slug}`}
                    >
                      {cargos.find((c) => c.slug === slug)?.name ?? slug}
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="max-h-60 overflow-y-auto rounded-lg border px-3" role="group" aria-label="Lista de cargos">
              {visibleCargos.length === 0 ? (
                <p className="py-3 text-sm text-muted-foreground">Ningún cargo coincide con «{search}».</p>
              ) : (
                visibleCargos.map((c) => {
                  const checked = selected.includes(c.slug)
                  return (
                    <Label
                      key={c.slug}
                      htmlFor={`${formId}-c-${c.slug}`}
                      className="flex min-h-10 items-center gap-3 font-normal"
                    >
                      <Checkbox
                        id={`${formId}-c-${c.slug}`}
                        checked={checked}
                        disabled={!checked && atMax}
                        onCheckedChange={() => setSelected((p) => toggle(p, c.slug))}
                      />
                      {c.name}
                    </Label>
                  )
                })
              )}
            </div>
          </fieldset>

          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">
              Regiones <span className="font-normal text-muted-foreground">(sin marcar: todo Chile)</span>
            </legend>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {regions.map((r) => (
                <Label key={r.slug} htmlFor={`${formId}-r-${r.slug}`} className="flex min-h-10 items-center gap-3 font-normal">
                  <Checkbox
                    id={`${formId}-r-${r.slug}`}
                    checked={selRegions.includes(r.slug)}
                    onCheckedChange={() => setSelRegions((p) => toggle(p, r.slug))}
                  />
                  {r.name}
                </Label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-6 sm:grid-cols-2">
            <fieldset className="grid content-start gap-1">
              <legend className="mb-1 text-sm font-medium">Modalidad</legend>
              {(Object.keys(modalityLabels) as Modality[]).map((m) => (
                <Label key={m} htmlFor={`${formId}-m-${m}`} className="flex min-h-10 items-center gap-3 font-normal">
                  <Checkbox id={`${formId}-m-${m}`} checked={modalities.includes(m)} onCheckedChange={() => setModalities((p) => toggle(p, m))} />
                  {modalityLabels[m]}
                </Label>
              ))}
            </fieldset>
            <fieldset className="grid content-start gap-1">
              <legend className="mb-1 text-sm font-medium">Jornada</legend>
              {(Object.keys(scheduleLabels) as Schedule[]).map((s) => (
                <Label key={s} htmlFor={`${formId}-s-${s}`} className="flex min-h-10 items-center gap-3 font-normal">
                  <Checkbox id={`${formId}-s-${s}`} checked={schedules.includes(s)} onCheckedChange={() => setSchedules((p) => toggle(p, s))} />
                  {scheduleLabels[s]}
                </Label>
              ))}
            </fieldset>
          </div>

          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor={`${formId}-salary`}>Sueldo mínimo mensual en pesos (opcional)</Label>
            <Input
              id={`${formId}-salary`}
              inputMode="numeric"
              value={minSalary}
              onChange={(e) => setMinSalary(e.target.value)}
              placeholder="Ej: 900000"
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">Solo compara con ofertas que declaren su sueldo.</p>
          </div>

          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-medium">Frecuencia</legend>
            <RadioGroup value={frequency} onValueChange={(v) => setFrequency(v as AlertFrequency)} className="grid gap-1">
              {FREQUENCIES.map((f) => (
                <Label key={f} htmlFor={`${formId}-f-${f}`} className="flex min-h-10 items-center gap-3 font-normal">
                  <RadioGroupItem id={`${formId}-f-${f}`} value={f} />
                  {frequencyLabels[f]}
                </Label>
              ))}
            </RadioGroup>
            <p className="text-xs text-muted-foreground">
              Se guarda para cuando existan los avisos por correo y notificaciones. Hoy los avisos llegan a tu panel.
            </p>
          </fieldset>

          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-medium">Cómo te avisamos</legend>
            <RadioGroup value="app" className="grid gap-1">
              {CHANNELS.filter((c) => c !== "push").map((c) => {
                const enabled = ENABLED_CHANNELS.includes(c)
                return (
                  <div key={c} className="flex flex-wrap items-center gap-x-3">
                    <Label
                      htmlFor={`${formId}-ch-${c}`}
                      className="flex min-h-10 items-center gap-3 font-normal has-disabled:cursor-not-allowed has-disabled:text-muted-foreground"
                    >
                      <RadioGroupItem id={`${formId}-ch-${c}`} value={c} disabled={!enabled} />
                      {channelLabels[c]}
                    </Label>
                    {!enabled && (
                      <span className="rounded-md border border-dashed border-foreground/40 px-1.5 text-xs text-muted-foreground">
                        Próximamente
                      </span>
                    )}
                  </div>
                )
              })}
            </RadioGroup>
            <PushComingSoon source="alertas" />
          </fieldset>

          <div aria-live="polite">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg">
              {editingId ? "Guardar cambios" : "Crear alerta"}
            </Button>
            {editingId && (
              <Button type="button" size="lg" variant="outline" onClick={reset}>
                Cancelar edición
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Te avisamos de ofertas que calzan. No postulamos por ti.</p>
        </form>
      </section>

      <section aria-labelledby={`${formId}-list`} className="min-w-0">
        <h2 id={`${formId}-list`} className="text-lg font-semibold">
          Tus alertas
        </h2>
        <div aria-live="polite">{notice && <p className="mt-2 text-sm">{notice}</p>}</div>
        {alerts.length === 0 ? (
          <EmptyState className="mt-4" title="Aún no tienes alertas" description="Crea una con el formulario." />
        ) : (
          <ul className="mt-4 divide-y rounded-xl border">
            {alerts.map((alert) => (
              <li key={alert.id} className="grid gap-3 px-4 py-4">
                <div className="min-w-0">
                  <p className={cn("font-medium", !alert.active && "text-muted-foreground")}>{alertTitle(alert, cargos)}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{alertDetails(alert, regions)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Label className="mr-auto flex min-h-10 items-center gap-2 text-sm font-normal">
                    <Switch checked={alert.active} onCheckedChange={(v) => setActive(alert, v)} />
                    {alert.active ? "Activa" : "En pausa"}
                  </Label>
                  <Button variant="outline" size="sm" onClick={() => edit(alert)}>
                    Editar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setToDelete(alert)}>
                    Eliminar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={toDelete !== null}
        title="¿Eliminar esta alerta?"
        description="Se borra de este navegador junto con sus avisos. No se puede deshacer."
        confirmLabel="Eliminar alerta"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
