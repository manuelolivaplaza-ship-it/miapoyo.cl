"use client"

import { CheckIcon, LockIcon } from "lucide-react"
import { useId, useState } from "react"
import type { CargoOption, RegionOption } from "@/components/alerts/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  ACCOUNT_LEVELS,
  currentLevel,
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  isLevelComplete,
  MODALITY_OPTIONS,
  normalizeChileanPhone,
  type AccountLevel,
} from "@/lib/account/levels"
import { updateAccountProfile } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"

interface ProfileLevelsProps {
  cargos: CargoOption[]
  regions: RegionOption[]
}

// «Tu perfil» por niveles. Nivel 1 (correo) ya está al crear la cuenta; 2 y 3 se completan aquí, en orden.
export function ProfileLevels({ cargos, regions }: ProfileLevelsProps) {
  const { profile } = useProfile()
  const [editing, setEditing] = useState<number | null>(null)
  if (!profile) return null

  const reached = currentLevel(profile)
  const nextLevel = ACCOUNT_LEVELS.find((l) => !isLevelComplete(profile, l))?.level ?? null
  const label = (slug: string | undefined, list: { slug: string; name: string }[]) =>
    list.find((x) => x.slug === slug)?.name ?? slug

  function summary(level: AccountLevel, p: LocalProfile): string {
    if (level.level === 1) return p.email ?? ""
    if (level.level === 2) return [p.name, p.phone, label(p.region, regions)].filter(Boolean).join(" · ")
    if (level.level === 3) return [label(p.cargo, cargos), p.experience, p.education, p.modality].filter(Boolean).join(" · ")
    return `${p.workHistory?.length ?? 0} experiencias · ${p.educationHistory?.length ?? 0} estudios`
  }

  return (
    <section id="perfil" aria-labelledby="perfil-titulo" className="mb-12 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="perfil-titulo" className="display text-4xl">
            Tu perfil
          </h2>
          <p className="mt-2 text-muted-foreground">
            Complétalo cuando quieras. Cada nivel es opcional y puedes cambiarlo después.
          </p>
        </div>
        <p className="text-sm font-medium">
          Nivel {reached} de {ACCOUNT_LEVELS.length}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-1.5" aria-hidden="true">
        {ACCOUNT_LEVELS.map((l) => (
          <span key={l.level} className={cn("h-1.5 rounded-full", l.level <= reached ? "bg-foreground" : "bg-muted")} />
        ))}
      </div>

      <ol className="mt-6 grid gap-3">
        {ACCOUNT_LEVELS.map((level) => {
          const complete = isLevelComplete(profile, level)
          const locked = !complete && nextLevel !== null && level.level > nextLevel
          const open = !locked && (editing === level.level || (level.level === nextLevel && editing === null))
          return (
            <li key={level.level} className={cn("rounded-2xl border p-5 sm:p-6", locked && "bg-muted/40")}>
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium",
                    complete ? "bg-primary text-primary-foreground" : "border",
                  )}
                  aria-hidden="true"
                >
                  {complete ? <CheckIcon className="size-4" /> : locked ? <LockIcon className="size-3.5" /> : level.level}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">
                    Nivel {level.level}: {level.title}
                    <span className="sr-only">{complete ? ", completo" : locked ? ", bloqueado" : ", pendiente"}</span>
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{level.purpose}</p>
                  {complete && !open && <p className="mt-2 truncate text-sm">{summary(level, profile)}</p>}
                  {locked && (
                    <p className="mt-2 text-sm text-muted-foreground">Completa el nivel {level.level - 1} para seguir.</p>
                  )}
                  {open && level.level === 2 && (
                    <ContactForm profile={profile} regions={regions} onDone={() => setEditing(null)} />
                  )}
                  {open && level.level === 3 && (
                    <WorkForm profile={profile} cargos={cargos} onDone={() => setEditing(null)} />
                  )}
                </div>
                {complete && level.level > 1 && !open && (
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing(level.level)}>
                    Editar<span className="sr-only"> nivel {level.level}</span>
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">
        Tu perfil se guarda en tu cuenta. Puedes descargarlo o borrarlo desde «Tus datos».
      </p>
    </section>
  )
}

function useField() {
  const id = useId()
  return (name: string) => ({ id: `${id}-${name}`, name })
}

function ContactForm({ profile, regions, onDone }: { profile: LocalProfile; regions: RegionOption[]; onDone: () => void }) {
  const field = useField()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    const data = new FormData(e.currentTarget)
    const name = String(data.get("name") ?? "").trim()
    const phone = normalizeChileanPhone(String(data.get("phone") ?? ""))
    const region = String(data.get("region") ?? "")
    if (name.length < 2) return setError("Escribe tu nombre.")
    if (!phone) return setError("Revisa el teléfono: un celular chileno tiene 9 dígitos y empieza con 9.")
    if (!region) return setError("Elige tu región.")
    setError(null)
    setSaving(true)
    try {
      await updateAccountProfile({ name, phone, region })
      track("profile_level", { level: 2 })
      onDone()
    } catch (error) {
      setError(error instanceof Error ? error.message : "No pudimos guardar tu perfil.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor={field("name").id}>Nombre</Label>
        <Input {...field("name")} defaultValue={profile.name} autoComplete="name" className="h-11" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={field("phone").id}>Celular</Label>
        <Input
          {...field("phone")}
          defaultValue={profile.phone}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+56 9 1234 5678"
          className="h-11"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={field("region").id}>Región</Label>
        <NativeSelect {...field("region")} defaultValue={profile.region ?? ""} className="w-full! [&_select]:h-11">
          <NativeSelectOption value="">Elige una región</NativeSelectOption>
          {regions.map((r) => (
            <NativeSelectOption key={r.slug} value={r.slug}>
              {r.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <FormFooter error={error} saving={saving} />
    </form>
  )
}

function WorkForm({ profile, cargos, onDone }: { profile: LocalProfile; cargos: CargoOption[]; onDone: () => void }) {
  const field = useField()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const selects = [
    { name: "experience", label: "Experiencia", options: EXPERIENCE_OPTIONS, value: profile.experience },
    { name: "education", label: "Estudios", options: EDUCATION_OPTIONS, value: profile.education },
    { name: "modality", label: "Modalidad que prefieres", options: MODALITY_OPTIONS, value: profile.modality },
  ] as const

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    const data = new FormData(e.currentTarget)
    const values = Object.fromEntries(
      ["cargo", "experience", "education", "modality"].map((k) => [k, String(data.get(k) ?? "")]),
    )
    if (Object.values(values).some((v) => !v)) return setError("Completa los cuatro campos para cerrar este nivel.")
    setError(null)
    setSaving(true)
    try {
      await updateAccountProfile(values)
      track("profile_level", { level: 3 })
      onDone()
    } catch (error) {
      setError(error instanceof Error ? error.message : "No pudimos guardar tu perfil.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor={field("cargo").id}>Cargo que tienes o buscas</Label>
        <NativeSelect {...field("cargo")} defaultValue={profile.cargo ?? ""} className="w-full! [&_select]:h-11">
          <NativeSelectOption value="">Elige un cargo</NativeSelectOption>
          {cargos.map((c) => (
            <NativeSelectOption key={c.slug} value={c.slug}>
              {c.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {selects.map((s) => (
        <div key={s.name} className="grid gap-2">
          <Label htmlFor={field(s.name).id}>{s.label}</Label>
          <NativeSelect {...field(s.name)} defaultValue={s.value ?? ""} className="w-full! [&_select]:h-11">
            <NativeSelectOption value="">Elige una opción</NativeSelectOption>
            {s.options.map((o) => (
              <NativeSelectOption key={o} value={o}>
                {o}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      ))}
      <FormFooter error={error} saving={saving} />
    </form>
  )
}

function FormFooter({ error, saving }: { error: string | null; saving: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
      <Button type="submit" className="h-11 w-fit rounded-full px-6" disabled={saving}>
        {saving ? "Guardando…" : "Guardar"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
