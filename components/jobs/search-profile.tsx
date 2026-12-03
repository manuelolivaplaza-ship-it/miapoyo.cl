"use client"

import { ArrowRightIcon, ChevronDownIcon, FileTextIcon, SlidersHorizontalIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { emptySearchProfile, searchProfileSchema, type SearchProfile } from "@/lib/jobs/catalog-model"
import { listUnique } from "@/lib/jobs/catalog-normalize"
import { projectResume, shareOpenResume } from "@/lib/jobs/cv-bridge"
import { scheduleLabels } from "@/lib/jobs/types"
import type { Resume } from "@/lib/resume/model"
import { loadSavedCv, storedToResume } from "@/lib/resume/storage"

type Draft = Omit<SearchProfile, "roles" | "skills" | "minSalary" | "years"> & {
  roles: string; skills: string; minSalary: string; years: string
}
export type SearchOption = { slug: string; name: string }

const draftFrom = (profile: SearchProfile): Draft => ({
  ...profile, roles: profile.roles.join(", "), skills: profile.skills.join(", "),
  minSalary: profile.minSalary?.toString() ?? "", years: profile.years?.toString() ?? "",
})

function terms(text: string, maximum: number, length: number) {
  return listUnique(text.split(/[,;\n]+/).map((item) => item.trim().slice(0, length)).filter(Boolean)).slice(0, maximum)
}

export function JobProfileForm(props: {
  initial: SearchProfile | null
  regions: SearchOption[]
  roles: SearchOption[]
  owner: string
  openCv: Resume | null
  showCvImport: boolean
  startWithPreferences?: boolean
  onApply: (profile: SearchProfile) => void
  onSave: (profile: SearchProfile) => boolean
  onRequireAccount: (pending: SearchProfile) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState<Draft>(() => draftFrom(props.initial ?? emptySearchProfile()))
  const [consent, setConsent] = useState(false)
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [preferences, setPreferences] = useState(Boolean(props.startWithPreferences))
  const change = <K extends keyof Draft,>(field: K, value: Draft[K]) => setDraft((current) => ({ ...current, [field]: value }))

  function getProfile() {
    const parsed = searchProfileSchema.safeParse({
      ...draft, roles: terms(draft.roles, 6, 90), skills: terms(draft.skills, 30, 70),
      minSalary: draft.minSalary ? Number(draft.minSalary) : null,
      years: draft.years ? Number(draft.years.replace(",", ".")) : null,
    })
    if (!parsed.success || !parsed.data.roles.length) {
      setError(!parsed.success ? "Revisa la comuna, el sueldo y los años de experiencia." : "Escribe al menos un cargo objetivo.")
      return null
    }
    setError("")
    return parsed.data
  }

  function save() {
    const next = getProfile()
    if (!next || !consent) return
    if (!props.owner) {
      props.onRequireAccount(next)
      return
    }
    const saved = props.onSave(next)
    setMessage(saved ? "Guardamos tu perfil en este navegador." : "")
    setError(saved ? "" : "El navegador impidió guardar el perfil.")
  }

  function fillFromCv(resume: Resume) {
    const projected = projectResume(resume)
    setDraft((current) => ({
      ...current,
      roles: projected.roles.length ? projected.roles.join(", ") : current.roles,
      skills: projected.skills.length ? projected.skills.join(", ") : current.skills,
      years: projected.years?.toString() ?? current.years,
    }))
    setMessage("Cargamos cargo, habilidades y experiencia con fechas suficientes. Revísalos antes de buscar.")
    setError("")
  }

  async function importSaved() {
    if (!props.owner || !password || busy) return
    setBusy(true)
    setError("")
    try {
      const stored = await loadSavedCv(props.owner, password)
      const resume = stored ? storedToResume(stored) : null
      if (!resume) { setError("Este navegador no tiene un CV guardado para esta cuenta."); return }
      shareOpenResume(resume)
      fillFromCv(resume)
      setPassword("")
    } catch {
      setError("No pudimos abrir el CV. Revisa la clave de tu copia cifrada.")
    } finally { setBusy(false) }
  }

  return (
    <form noValidate aria-label="Perfil de búsqueda" className="space-y-4" onSubmit={(event) => {
      event.preventDefault()
      const next = getProfile()
      if (next) props.onApply(next)
    }}>
      <div className="flex items-start gap-2.5 lg:border-b lg:pb-4">
        <SlidersHorizontalIcon className="mt-1 size-4 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="font-semibold">Tu perfil de búsqueda</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">Define lo que buscas para ordenar las ofertas por calce.</p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id + "-roles"}>Cargos objetivo</Label>
        <Input id={id + "-roles"} list={id + "-rolelist"} autoComplete="off" value={draft.roles} maxLength={410} placeholder="Ej. Analista de datos" className="h-11 text-base lg:text-sm"
          onChange={(event) => change("roles", event.target.value)} />
        <datalist id={id + "-rolelist"}>{props.roles.map(({ slug, name }) => <option key={slug} value={name} />)}</datalist>
        <p className="text-xs text-muted-foreground">Puedes separar hasta seis cargos con comas.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <Button type="submit" className="h-11 min-w-0 rounded-xl px-2">Ver ofertas <ArrowRightIcon aria-hidden="true" /></Button>
        <Button type="button" variant="outline" className="h-11 min-w-0 rounded-xl px-2" aria-expanded={preferences}
          aria-controls={id + "-preferences"} onClick={() => setPreferences(!preferences)}>
          Preferencias <ChevronDownIcon aria-hidden="true" className={preferences ? "rotate-180" : ""} />
        </Button>
      </div>
      <div id={id + "-preferences"} className={preferences ? "space-y-4" : "hidden space-y-4 lg:block"}>
        <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-1 xl:grid-cols-2">
          <div className="col-span-full space-y-1.5">
            <Label htmlFor={id + "-where"}>Dónde quieres trabajar</Label>
            <NativeSelect id={id + "-where"} value={draft.locationMode} className="w-full" onChange={(event) => change("locationMode", event.target.value as Draft["locationMode"])}>
              <NativeSelectOption value="ambas">En mi zona o remoto</NativeSelectOption>
              <NativeSelectOption value="local">Solo en mi zona</NativeSelectOption>
              <NativeSelectOption value="remoto">Solo remoto</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id + "-region"}>Región</Label>
            <NativeSelect id={id + "-region"} value={draft.region} disabled={draft.locationMode === "remoto"} className="w-full" onChange={(event) => change("region", event.target.value)}>
              <NativeSelectOption value="">Todo Chile</NativeSelectOption>
              {props.regions.map(({ slug, name }) => <NativeSelectOption key={slug} value={slug}>{name}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id + "-comuna"}>Comuna</Label>
            <Input id={id + "-comuna"} value={draft.comuna} disabled={draft.locationMode === "remoto"} maxLength={85} placeholder="Opcional" className="h-11 text-base lg:text-sm"
              onChange={(event) => change("comuna", event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id + "-schedule"}>Jornada</Label>
            <NativeSelect id={id + "-schedule"} value={draft.schedule} className="w-full" onChange={(event) => change("schedule", event.target.value as Draft["schedule"])}>
              <NativeSelectOption value="">Cualquiera</NativeSelectOption>
              {Object.entries(scheduleLabels).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id + "-salary"}>Sueldo mensual mínimo</Label>
            <Input id={id + "-salary"} type="number" min="0" max="50000000" step="1" inputMode="numeric" value={draft.minSalary} placeholder="CLP" className="h-11 text-base lg:text-sm"
              onChange={(event) => change("minSalary", event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id + "-years"}>Años de experiencia</Label>
            <Input id={id + "-years"} type="number" min="0" max="60" step="0.1" inputMode="decimal" value={draft.years} placeholder="Ej. 3" className="h-11 text-base lg:text-sm"
              onChange={(event) => change("years", event.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id + "-skills"}>Habilidades</Label>
          <Input id={id + "-skills"} value={draft.skills} maxLength={1600} placeholder="Ej. Excel, SQL, atención al cliente" className="h-11 text-base lg:text-sm"
            onChange={(event) => change("skills", event.target.value)} />
          <p className="text-xs text-muted-foreground">Sepáralas con comas.</p>
        </div>
      </div>
      <details open={props.showCvImport || undefined} className="rounded-xl border bg-muted/50 px-3">
        <summary className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <FileTextIcon className="size-4" aria-hidden="true" /> Autocompletar con mi CV <ChevronDownIcon className="ml-auto size-4" aria-hidden="true" />
        </summary>
        <div className="space-y-2.5 pb-3">
          {props.openCv && <Button type="button" variant="outline" className="min-h-10" onClick={() => fillFromCv(props.openCv!)}>Usar CV de esta pestaña</Button>}
          {props.owner ? (
            <>
              <Label htmlFor={id + "-vault"}>Clave de tu copia cifrada</Label>
              <Input id={id + "-vault"} type="password" value={password} autoComplete="off" maxLength={256} onChange={(event) => setPassword(event.target.value)} className="h-10 bg-background" />
              <Button type="button" variant="outline" className="min-h-10" disabled={!password || busy} onClick={() => void importSaved()}>{busy ? "Abriendo…" : "Usar CV guardado"}</Button>
            </>
          ) : <p className="text-xs text-muted-foreground">Ingresa para recuperar una copia cifrada o abre tu CV en el editor.</p>}
          <Link href="/cv/crear/editor" className="inline-flex min-h-10 items-center text-xs font-medium underline underline-offset-4">Abrir editor de CV</Link>
        </div>
      </details>
      <div className={preferences ? "space-y-3" : "hidden space-y-3 lg:block"}>
        <div className="flex items-start gap-2">
          <Checkbox id={id + "-store"} checked={consent} className="mt-0.5" onCheckedChange={(value) => setConsent(value === true)} />
          <Label htmlFor={id + "-store"} className="block text-xs leading-relaxed text-muted-foreground">Acepto guardar el perfil y mis estados de postulación en este navegador con mi cuenta.</Label>
        </div>
        <div className="flex items-start gap-2">
          <Checkbox id={id + "-alerts"} checked={draft.alerts} className="mt-0.5" onCheckedChange={(value) => change("alerts", value === true)} />
          <Label htmlFor={id + "-alerts"} className="block text-xs leading-relaxed text-muted-foreground">Avísame dentro de MiApoyo cuando detecte ofertas con calce alto. Activo al guardar el perfil.</Label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="hidden min-h-11 flex-1 rounded-xl lg:inline-flex">Ver ofertas</Button>
          <Button type="submit" className="min-h-11 flex-1 rounded-xl lg:hidden">Aplicar preferencias</Button>
          <Button type="button" variant="outline" disabled={!consent} className="min-h-11 rounded-xl" onClick={save}>Guardar perfil</Button>
        </div>
      </div>
      {message && <p role="status" className="rounded-xl border bg-muted p-2.5 text-xs">{message}</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </form>
  )
}
