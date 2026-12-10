"use client"

import { CheckIcon, Loader2Icon, PlusIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { EXPERIENCE_OPTIONS } from "@/lib/account/levels"
import { updateAccountProfile } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { track } from "@/lib/analytics"
import { formatCLP } from "@/lib/format"
import type { CargoRefOption, RegionRefOption } from "@/lib/jobs/radar"
import { defaultRadarPreferences, type RadarPreferences } from "@/lib/platform/types"
import { WorkspaceHeader } from "./workspace-header"

export type { CargoRefOption, RegionRefOption }

const SUGGESTED_SKILLS = [
  "Excel",
  "Atención al cliente",
  "SQL",
  "Power BI",
  "Gestión administrativa",
  "Ventas",
  "Contabilidad",
  "SAP",
  "Inglés",
  "Python",
  "Logística",
  "Liderazgo de equipos",
]

export function OnboardingWizard({
  profile,
  cargos,
  regions,
  onCompleted,
}: {
  profile: LocalProfile
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
  onCompleted?: () => void
}) {
  const id = useId()
  const [step, setStep] = useState<1 | 2>(1)
  const [cargoSlug, setCargoSlug] = useState(profile.cargo ?? "analista-de-datos")
  const [regionSlug, setRegionSlug] = useState(profile.region ?? "metropolitana")
  const [locationMode, setLocationMode] = useState<RadarPreferences["locationMode"]>(
    profile.radar?.locationMode ?? "ambas",
  )
  const [experience, setExperience] = useState(profile.experience ?? "")
  const [minSalaryInput, setMinSalaryInput] = useState(
    profile.radar?.minSalary ? String(profile.radar.minSalary) : "",
  )
  const [skills, setSkills] = useState<string[]>(profile.radar?.skills ?? [])
  const [skillDraft, setSkillDraft] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const customSkills = skills.filter((s) => !SUGGESTED_SKILLS.some((sug) => sug.toLowerCase() === s.toLowerCase()))
  const selectedCargo = cargos.find((c) => c.slug === cargoSlug) ?? null
  const regionalSalary = selectedCargo && regionSlug ? selectedCargo.byRegion[regionSlug] : null
  const refP50 = regionalSalary?.p50 ?? selectedCargo?.nationalP50 ?? null
  const refP25 = regionalSalary?.p50 ? regionalSalary.p25 : (selectedCargo?.nationalP25 ?? null)
  const refP75 = regionalSalary?.p50 ? (regionalSalary.p75 ?? null) : (selectedCargo?.nationalP75 ?? null)
  const refScope =
    regionalSalary?.p50 && regionSlug
      ? (regions.find((r) => r.slug === regionSlug)?.name ?? "tu región")
      : "Chile"

  function toggleSkill(skill: string) {
    const clean = skill.trim()
    if (!clean) return
    setSkills((prev) =>
      prev.some((s) => s.toLowerCase() === clean.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== clean.toLowerCase())
        : prev.length < 25
          ? [...prev, clean]
          : prev,
    )
  }

  function addCustomSkill() {
    const clean = skillDraft.trim()
    if (!clean) return
    toggleSkill(clean)
    setSkillDraft("")
  }

  function goToStep2(e: React.FormEvent) {
    e.preventDefault()
    if (!cargoSlug) {
      setError("Elige el cargo principal que estás buscando.")
      return
    }
    if (locationMode !== "remoto" && !regionSlug) {
      setError("Elige tu región o selecciona solo modalidad remota.")
      return
    }
    setError(null)
    setStep(2)
  }

  async function finishSetup(e: React.FormEvent) {
    e.preventDefault()
    if (saving || !selectedCargo) return
    setError(null)
    setSaving(true)

    const parsedMinSalary = minSalaryInput.trim() ? Number(minSalaryInput.replace(/\D/g, "")) : null
    const minSalary = parsedMinSalary && parsedMinSalary >= 100_000 ? parsedMinSalary : null

    const yearsMap: Record<string, number> = {
      "Sin experiencia": 0,
      "Menos de 1 año": 0.5,
      "1 a 2 años": 1.5,
      "1 a 3 años": 2,
      "3 a 5 años": 4,
      "Más de 5 años": 6,
    }
    const years = experience in yearsMap ? yearsMap[experience] : null
    const modalityLabel =
      locationMode === "remoto" ? "Remota" : locationMode === "local" ? "Presencial" : "Híbrida"

    const radar: RadarPreferences = {
      ...defaultRadarPreferences(),
      ...(profile.radar ?? {}),
      roles: [selectedCargo.name],
      region: regionSlug,
      locationMode,
      minSalary,
      years,
      skills,
      alerts: true,
    }

    try {
      await updateAccountProfile({
        ...(regionSlug ? { region: regionSlug } : {}),
        cargo: selectedCargo.slug,
        ...(experience ? { experience } : {}),
        modality: modalityLabel,
        radar,
        onboardingCompleted: true,
      })
      track("job_profile_complete", { role: selectedCargo.slug, locationMode })
      onCompleted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar tu configuración. Intenta de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceHeader
        section="Configuración inicial"
        title="Define tu objetivo laboral"
        actions={
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Paso {step} de 2</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-6 rounded-full bg-foreground" />
              <span className={`h-1.5 w-6 rounded-full ${step === 2 ? "bg-foreground" : "bg-black/12"}`} />
            </div>
          </div>
        }
      />

      <div className="mx-auto grid w-full max-w-5xl gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)] lg:py-8">
        <div className="rounded-xl border border-black/[0.08] bg-background p-5 sm:p-6">
          <h2 className="display text-[1.625rem] leading-tight text-foreground">
            {step === 1 ? "¿Qué cargo buscas y bajo qué modalidad?" : "Tu experiencia y herramientas"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {step === 1
              ? "Usaremos esta preferencia para filtrar el catálogo de avisos autorizados y mostrarte el sueldo oficial del INE."
              : "Selecciona las herramientas que manejas para calcular automáticamente tu porcentaje de calce con cada oferta."}
          </p>

          {step === 1 ? (
            <form onSubmit={goToStep2} noValidate className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-cargo`} className="text-xs font-medium">
                  Cargo principal buscado
                </Label>
                <NativeSelect
                  id={`${id}-cargo`}
                  value={cargoSlug}
                  onChange={(e) => setCargoSlug(e.target.value)}
                  className="w-full! [&_select]:h-10"
                >
                  <NativeSelectOption value="">Selecciona un cargo</NativeSelectOption>
                  {cargos.map((c) => (
                    <NativeSelectOption key={c.slug} value={c.slug}>
                      {c.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-mode`} className="text-xs font-medium">
                    Modalidad aceptada
                  </Label>
                  <NativeSelect
                    id={`${id}-mode`}
                    value={locationMode}
                    onChange={(e) => setLocationMode(e.target.value as RadarPreferences["locationMode"])}
                    className="w-full! [&_select]:h-10"
                  >
                    <NativeSelectOption value="ambas">Remoto, híbrido o presencial</NativeSelectOption>
                    <NativeSelectOption value="remoto">Solo trabajo remoto</NativeSelectOption>
                    <NativeSelectOption value="local">Presencial o híbrido en mi región</NativeSelectOption>
                  </NativeSelect>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-region`} className="text-xs font-medium">
                    Región de residencia
                  </Label>
                  <NativeSelect
                    id={`${id}-region`}
                    value={regionSlug}
                    onChange={(e) => setRegionSlug(e.target.value)}
                    className="w-full! [&_select]:h-10"
                  >
                    <NativeSelectOption value="">Elige tu región</NativeSelectOption>
                    {regions.map((r) => (
                      <NativeSelectOption key={r.slug} value={r.slug}>
                        {r.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 mt-2">
                <Link
                  href="/app/cv/editor?metodo=importar"
                  className="inline-flex min-h-10 items-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Importar desde mi CV en su lugar
                </Link>
                <Button type="submit" size="sm" className="min-h-10 rounded-lg px-5">
                  Siguiente paso
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={finishSetup} noValidate className="mt-6 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-exp`} className="text-xs font-medium">
                    Experiencia en el área
                  </Label>
                  <NativeSelect
                    id={`${id}-exp`}
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full! [&_select]:h-10"
                  >
                    <NativeSelectOption value="">Sin especificar por ahora</NativeSelectOption>
                    {EXPERIENCE_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-salary`} className="text-xs font-medium">
                    Piso salarial líquido opcional (CLP)
                  </Label>
                  <Input
                    id={`${id}-salary`}
                    inputMode="numeric"
                    placeholder={refP25 ? `Ej. ${refP25}` : "Sin mínimo excluyente"}
                    value={minSalaryInput}
                    onChange={(e) => setMinSalaryInput(e.target.value)}
                    className="h-10 rounded-lg text-sm"
                  />
                  {refP25 && (
                    <button
                      type="button"
                      onClick={() => setMinSalaryInput(String(refP25))}
                      className="w-fit text-left text-[0.6875rem] text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    >
                      Usar percentil 25 INE ({formatCLP(refP25)})
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor={`${id}-skill`} className="text-xs font-medium">
                    Herramientas o habilidades clave
                  </Label>
                  <span className="text-[0.6875rem] text-muted-foreground tabular-nums" aria-live="polite">
                    {skills.length === 0 ? "Ninguna elegida" : `${skills.length} ${skills.length === 1 ? "elegida" : "elegidas"}`}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input
                    id={`${id}-skill`}
                    value={skillDraft}
                    onChange={(e) => setSkillDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        addCustomSkill()
                      }
                    }}
                    placeholder="Añadir herramienta (ej. Tableau, Inglés)…"
                    className="h-10 rounded-lg text-sm"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addCustomSkill} className="min-h-10 shrink-0 rounded-lg">
                    <PlusIcon className="size-3.5" aria-hidden="true" />
                    Añadir
                  </Button>
                </div>

                <div className="mt-1 flex flex-wrap gap-1.5">
                  {SUGGESTED_SKILLS.map((skill) => {
                    const selected = skills.some((s) => s.toLowerCase() === skill.toLowerCase())
                    return (
                      <button
                        key={skill}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleSkill(skill)}
                        className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-foreground bg-foreground text-background"
                            : "border-black/10 bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        {selected && <CheckIcon className="size-3" aria-hidden="true" />}
                        {skill}
                      </button>
                    )
                  })}
                </div>

                {customSkills.length > 0 && (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Agregadas por ti:</span>
                    {customSkills.map((custom) => (
                      <button
                        key={custom}
                        type="button"
                        onClick={() => toggleSkill(custom)}
                        aria-label={`Quitar ${custom}`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border bg-muted px-2 text-foreground"
                      >
                        {custom}
                        <XIcon className="size-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 mt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setStep(1)} className="min-h-10 rounded-lg">
                  Atrás
                </Button>
                <Button type="submit" size="sm" disabled={saving} aria-busy={saving} className="min-h-10 rounded-lg px-5 disabled:opacity-100">
                  {saving && <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {saving ? "Armando tu radar…" : "Guardar y abrir mi radar"}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Resumen estructurado en vivo */}
        <aside
          aria-label="Resumen en vivo de tu radar"
          className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-5 sm:p-6"
        >
          <p className="text-[0.6875rem] font-medium text-muted-foreground">Vista previa del radar</p>
          <h3 className="mt-1 text-base font-semibold text-foreground">
            {selectedCargo ? selectedCargo.name : "Cargo por definir"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {locationMode === "remoto"
              ? "Modalidad remota desde Chile"
              : regionSlug
                ? `${regions.find((r) => r.slug === regionSlug)?.name ?? regionSlug} · ${
                    locationMode === "ambas" ? "Remoto o presencial" : "Presencial o híbrido"
                  }`
                : "Todo Chile"}
          </p>

          {selectedCargo && refP50 && (
            <div className="mt-5 rounded-lg border border-black/[0.07] bg-background p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-muted-foreground">Mediana líquida INE ({refScope})</span>
                <span className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
                  {formatCLP(refP50)}
                </span>
              </div>
              {refP25 && refP75 && (
                <div className="mt-3 space-y-1">
                  <div className="relative h-1.5 rounded-full bg-black/8" aria-hidden="true">
                    <div className="absolute inset-y-0 right-[20%] left-[20%] rounded-full bg-black/25" />
                    <div className="absolute -top-0.5 left-1/2 h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground" />
                  </div>
                  <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                    <span>P25: {formatCLP(refP25)}</span>
                    <span>P75: {formatCLP(refP75)}</span>
                  </div>
                </div>
              )}
              <p className="mt-2.5 text-[0.6875rem] leading-relaxed text-muted-foreground">
                Grupo ocupacional «{selectedCargo.groupName}» (INE, ESI).
              </p>
            </div>
          )}

          <ul className="mt-5 space-y-2 border-t border-black/[0.06] pt-4 text-xs text-muted-foreground">
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Cruce automático con equivalencias en español e inglés.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Respaldo completo del aviso al registrar cada postulación.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Simulador de entrevista enlazado a tu cargo y postulaciones.</span>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  )
}
