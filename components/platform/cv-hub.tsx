"use client"

import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  FileSearchIcon,
  FileUpIcon,
  ListChecksIcon,
  Loader2Icon,
  PencilLineIcon,
  PlusIcon,
  RefreshCwIcon,
  UserCheckIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { CvToolLoader } from "@/components/cv/cv-tool-loader"
import type { CargoOption, RegionOption } from "@/components/cv/cv-tool"
import { LoadingRows } from "@/components/site/states"
import { completedLevelsCount } from "@/lib/account/levels"
import { accountRequest, updateAccountProfile } from "@/lib/account/session"
import { useProfile } from "@/lib/alerts/use-local"
import { normalizeText } from "@/lib/jobs/match"
import { hydratePlatformForUser, updateResumeSummaryInStore, usePlatformStore } from "@/lib/platform/client-store"
import { defaultRadarPreferences } from "@/lib/platform/types"
import { hasProfileCvContent, profileToResume } from "@/lib/resume/profile-bridge"
import { toReactiveResume } from "@/lib/resume/rr-bridge"
import { hasGuestCv } from "@/lib/resume/storage"
import { WorkspaceHeader } from "./workspace-header"

const START_METHODS = [
  {
    id: "importar",
    href: "/app/cv/editor?metodo=importar",
    title: "Importar PDF o Word",
    description: "Sube tu archivo actual; separamos sus secciones para que lo edites aquí.",
    icon: FileUpIcon,
  },
  {
    id: "ia",
    href: "/app/cv/editor?metodo=ia",
    title: "Con preguntas guiadas",
    description: "Responde siete preguntas y armamos un currículum editable.",
    icon: ListChecksIcon,
  },
  {
    id: "manual",
    href: "/app/cv/editor?metodo=manual",
    title: "Desde cero",
    description: "Abre el editor con las secciones listas y vista previa en vivo.",
    icon: PencilLineIcon,
  },
] as const

const MAX_RADAR_SKILLS = 30

function formatUpdatedAt(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function CvHub({ cargos, regions }: { cargos: CargoOption[]; regions: RegionOption[] }) {
  const router = useRouter()
  const { ready: profileReady, profile } = useProfile()
  const store = usePlatformStore()
  const [syncingSkills, setSyncingSkills] = useState(false)
  const [buildingFromProfile, setBuildingFromProfile] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [syncMessage, setSyncMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  useEffect(() => {
    hydratePlatformForUser(profile?.id, profile?.email)
  }, [profile?.id, profile?.email])

  const { resumeSummary, ready: storeReady } = store

  const skillSync = useMemo(() => {
    const baseRadar = { ...defaultRadarPreferences(), ...(profile?.radar ?? {}) }
    const existing = baseRadar.skills
    const seen = new Set(existing.map((s) => normalizeText(s)).filter(Boolean))
    const merged = [...existing]
    let added = 0
    for (const raw of resumeSummary.extractedSkills) {
      const clean = raw.trim().slice(0, 70)
      const key = normalizeText(clean)
      if (!clean || !key || seen.has(key)) continue
      if (merged.length >= MAX_RADAR_SKILLS) break
      seen.add(key)
      merged.push(clean)
      added += 1
    }
    return { baseRadar, merged, added }
  }, [profile?.radar, resumeSummary.extractedSkills])

  const updatedLabel = useMemo(() => formatUpdatedAt(resumeSummary.updatedAt), [resumeSummary.updatedAt])
  const profileHasData = hasProfileCvContent(profile)
  const levelsDone = completedLevelsCount(profile)
  const guestSaved = !profile && profileReady ? hasGuestCv() : false

  async function handleBuildCvFromProfile() {
    if (!profile || buildingFromProfile) return
    setBuildingFromProfile(true)
    setSyncMessage(null)
    try {
      const cargoName = cargos.find((c) => c.slug === profile.cargo)?.name
      const regionName = regions.find((r) => r.slug === profile.region)?.name
      const resume = profileToResume(profile, { cargoName, regionName })
      const rrData = toReactiveResume(resume)
      const cvTitle = (profile.name?.trim() || "Mi currículum").slice(0, 64)

      try {
        window.sessionStorage.setItem("miapoyo:cv-borrador", JSON.stringify({ name: cvTitle, data: rrData }))
      } catch {
        // Almacenamiento de sesión opcional.
      }

      const res = await accountRequest<{
        savedInCloud: boolean
        updatedAt?: string
        extractedSkills: string[]
        extractedYears: number | null
      }>("/api/app/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: { format: "reactive-resume" as const, name: cvTitle, data: rrData },
        }),
      })

      updateResumeSummaryInStore({
        hasResume: true,
        updatedAt: res.updatedAt ?? new Date().toISOString(),
        extractedSkills: res.extractedSkills,
        extractedYears: res.extractedYears,
      })

      router.push("/app/cv/editor")
    } catch (error) {
      setSyncMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos armar el borrador desde tu perfil.",
      })
    } finally {
      setBuildingFromProfile(false)
    }
  }

  async function handleSyncRadarSkills() {
    if (!profile || syncingSkills || skillSync.added === 0) return
    setSyncingSkills(true)
    setSyncMessage(null)
    try {
      await updateAccountProfile({
        radar: {
          ...skillSync.baseRadar,
          skills: skillSync.merged,
        },
      })
      setSyncMessage({
        kind: "ok",
        text: `Agregamos ${skillSync.added} ${skillSync.added === 1 ? "habilidad" : "habilidades"} a tu radar de empleos.`,
      })
    } catch (error) {
      setSyncMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos sincronizar tus habilidades con el radar.",
      })
    } finally {
      setSyncingSkills(false)
    }
  }

  const hasResume = Boolean(profile) && storeReady && resumeSummary.hasResume
  const listReady = storeReady || !profile

  const metaLine = [
    updatedLabel ? `Actualizado ${updatedLabel}` : "Recién guardado",
    resumeSummary.extractedYears !== null
      ? `${resumeSummary.extractedYears} ${resumeSummary.extractedYears === 1 ? "año" : "años"} de experiencia`
      : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceHeader
        section="Herramientas"
        title="Currículum"
        subtitle="Tus currículums, listos para editar y descargar en PDF o Word"
      />

      <div className="p-4 sm:p-6 lg:px-10 lg:pt-1 lg:pb-12">
        {!profileReady || !listReady ? (
          <LoadingRows rows={2} label="Cargando tus currículums" />
        ) : (
          <div className="space-y-8">
            {/* Tus currículums: cada uno como una hoja que se abre en el editor, y al lado la forma de crear otro. */}
            <section aria-labelledby="mis-cv-titulo">
              <h2 id="mis-cv-titulo" className="text-base font-semibold tracking-tight text-foreground">
                Tus currículums
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {hasResume && (
                  <li className="flex">
                    <CvCard
                      name={profile?.name?.trim() || "Tu currículum"}
                      status="Guardado en tu cuenta"
                      meta={metaLine}
                      skills={resumeSummary.extractedSkills}
                      footer={
                        profileHasData ? (
                          <button
                            type="button"
                            disabled={buildingFromProfile}
                            onClick={() => void handleBuildCvFromProfile()}
                            className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:opacity-60"
                          >
                            {buildingFromProfile ? (
                              <Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <RefreshCwIcon className="size-3.5" aria-hidden="true" />
                            )}
                            {buildingFromProfile ? "Armando…" : "Rehacer con mi perfil"}
                          </button>
                        ) : null
                      }
                    />
                  </li>
                )}
                {!hasResume && guestSaved && (
                  <li className="flex">
                    <CvCard
                      name="Mi currículum"
                      status="Borrador en este navegador"
                      meta="Crea una cuenta para tenerlo en cualquier dispositivo."
                      skills={[]}
                    />
                  </li>
                )}
                <li className="flex">
                  <NewCvCard
                    first={!hasResume && !guestSaved}
                    fromProfile={
                      profile && profileHasData && !hasResume
                        ? {
                            detail: `Tu perfil ${levelsDone}/4 ya tiene datos: lo llenamos por ti.`,
                            busy: buildingFromProfile,
                            onClick: () => void handleBuildCvFromProfile(),
                          }
                        : undefined
                    }
                  />
                </li>
              </ul>
              {!profile && (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Sin cuenta tu borrador se cifra y queda en este navegador.{" "}
                  <Link href="/registro?seguir=%2Fapp%2Fcv" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                    Crear cuenta gratis
                  </Link>
                </p>
              )}
            </section>

            {hasResume && skillSync.added > 0 && (
              <section
                aria-label="Habilidades de tu currículum"
                className="flex flex-col gap-3 rounded-[1.5rem] bg-[#f5f5f3] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 lg:bg-white"
              >
                <p className="text-sm text-foreground">
                  Tu CV tiene {skillSync.added} {skillSync.added === 1 ? "habilidad" : "habilidades"} que tu radar de empleos aún no usa.
                </p>
                <button
                  type="button"
                  disabled={syncingSkills}
                  onClick={() => void handleSyncRadarSkills()}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity disabled:opacity-60"
                >
                  <RefreshCwIcon className={syncingSkills ? "size-4 animate-spin motion-reduce:animate-none" : "size-4"} aria-hidden="true" />
                  {syncingSkills ? "Sumando…" : "Sumar al radar"}
                </button>
              </section>
            )}

            {syncMessage && (
              <p
                role={syncMessage.kind === "error" ? "alert" : "status"}
                className={
                  syncMessage.kind === "error"
                    ? "rounded-2xl border border-destructive/40 px-4 py-3 text-xs text-destructive"
                    : "rounded-2xl bg-[#f5f5f3] px-4 py-3 text-xs lg:bg-white"
                }
              >
                {syncMessage.text}
              </p>
            )}

            {/* Revisar un archivo: herramienta secundaria, al final y plegada hasta que se pide. */}
            <section aria-labelledby="analizar-cv-titulo" className="overflow-hidden rounded-[1.5rem] bg-[#f5f5f3] lg:bg-white">
              <button
                type="button"
                aria-expanded={reviewOpen}
                aria-controls="analizar-cv-panel"
                onClick={() => setReviewOpen((open) => !open)}
                className="flex min-h-16 w-full items-center gap-3.5 p-4 text-left sm:p-5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-background text-foreground lg:bg-black/[0.05]" aria-hidden="true">
                  <FileSearchIcon className="size-[1.125rem]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span id="analizar-cv-titulo" className="block text-sm font-semibold text-foreground">
                    Revisar un archivo antes de enviarlo
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    Sube un PDF o Word y te decimos qué mejorar, con el sueldo oficial de tu cargo.
                  </span>
                </span>
                <ChevronDownIcon
                  className={reviewOpen ? "size-4 shrink-0 rotate-180 transition-transform" : "size-4 shrink-0 transition-transform"}
                  aria-hidden="true"
                />
              </button>
              {reviewOpen && (
                <div id="analizar-cv-panel" className="border-t border-black/[0.06] p-4 sm:p-6">
                  <div className="max-w-3xl">
                    <CvToolLoader cargos={cargos} regions={regions} />
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

/** Un currículum guardado: la hoja asoma desde arriba y toda la tarjeta abre el editor. */
function CvCard({
  name,
  status,
  meta,
  skills,
  footer,
}: {
  name: string
  status: string
  meta: string
  skills: string[]
  footer?: ReactNode
}) {
  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-[1.5rem] bg-[#f5f5f3] lg:bg-white lg:shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-20px_rgb(0_0_0/0.25)]">
      <div className="relative h-40 overflow-hidden bg-[radial-gradient(120%_100%_at_100%_0%,#fff0e3_0%,transparent_55%),radial-gradient(110%_100%_at_0%_100%,#e9edf2_0%,transparent_60%)]">
        <CvPaper
          name={name}
          skills={skills}
          className="absolute top-5 left-1/2 w-40 -translate-x-1/2 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none"
        />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
          {status}
        </p>
        <h3 className="display mt-1 truncate text-[1.5rem] leading-tight text-foreground">
          {/* Enlace estirado: toda la tarjeta abre el editor. */}
          <Link href="/app/cv/editor" className="after:absolute after:inset-0 after:content-['']">
            {name}
          </Link>
        </h3>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">{meta}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-semibold text-background">
            <PencilLineIcon className="size-4" aria-hidden="true" />
            Editar y descargar
          </span>
          {footer}
        </div>
      </div>
    </article>
  )
}

/** Crear otro currículum: las formas de empezar en filas cortas, sin pasar por otra página. */
function NewCvCard({
  first,
  fromProfile,
}: {
  first: boolean
  fromProfile?: { detail: string; busy: boolean; onClick: () => void }
}) {
  return (
    <div className="flex w-full flex-col rounded-[1.5rem] border border-dashed border-black/15 p-2 sm:p-2.5">
      <div className="flex items-center gap-3 px-2.5 pt-2.5 pb-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background" aria-hidden="true">
          <PlusIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-semibold text-foreground">{first ? "Crea tu currículum" : "Nuevo currículum"}</p>
          <p className="text-xs text-muted-foreground">14 plantillas · PDF o Word</p>
        </div>
      </div>
      <ul className="mt-1 space-y-0.5">
        {fromProfile && (
          <li>
            <button
              type="button"
              disabled={fromProfile.busy}
              onClick={fromProfile.onClick}
              className="flex min-h-14 w-full items-center gap-3 rounded-[1.125rem] bg-[#f5f5f3] px-2.5 py-2 text-left transition-colors hover:bg-black/[0.06] disabled:opacity-60"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-background" aria-hidden="true">
                {fromProfile.busy ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" /> : <UserCheckIcon className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{fromProfile.busy ? "Armando tu borrador…" : "Con los datos de mi perfil"}</span>
                <span className="block text-xs text-muted-foreground">{fromProfile.detail}</span>
              </span>
              <ArrowRightIcon className="size-4 shrink-0 text-foreground/50" aria-hidden="true" />
            </button>
          </li>
        )}
        {START_METHODS.map(({ id, href, title, description, icon: Icon }) => (
          <li key={id}>
            <Link
              href={href}
              className="flex min-h-14 items-center gap-3 rounded-[1.125rem] px-2.5 py-2 transition-colors hover:bg-black/[0.04] active:bg-black/[0.06]"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-black/[0.05]" aria-hidden="true">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{title}</span>
                <span className="block text-xs text-muted-foreground">{description}</span>
              </span>
              <ArrowRightIcon className="size-4 shrink-0 text-foreground/50" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Hoja de CV en miniatura con el nombre y, si hay, las primeras habilidades. */
function CvPaper({ name, skills, className }: { name: string; skills: string[]; className?: string }) {
  const chips = skills.length > 0 ? skills.slice(0, 3) : ["Excel", "Atención", "SAP"]
  return (
    <div
      aria-hidden="true"
      className={
        "aspect-[1/1.32] rounded-xl border border-black/[0.08] bg-white p-4 text-foreground shadow-[0_24px_48px_-24px_rgb(0_0_0/0.35)] " +
        (className ?? "")
      }
    >
      <p className="display truncate text-[1.0625rem] leading-none">{name}</p>
      <div className="mt-2 h-1.5 w-2/3 rounded-full bg-black/15" />
      <div className="mt-3 h-px bg-black/10" />
      <p className="mt-2.5 text-[0.5rem] font-semibold tracking-wide text-black/50">EXPERIENCIA</p>
      {[0.9, 0.75, 0.82].map((w, i) => (
        <div key={i} className="mt-1.5 h-1 rounded-full bg-black/10" style={{ width: `${w * 100}%` }} />
      ))}
      <div className="mt-3 flex flex-wrap gap-1">
        {chips.map((t) => (
          <span key={t} className="max-w-full truncate rounded bg-foreground px-1.5 py-0.5 text-[0.5rem] font-medium text-background">
            {t}
          </span>
        ))}
      </div>
    </div>
  )
}
