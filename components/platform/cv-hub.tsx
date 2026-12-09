"use client"

import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  FileSearchIcon,
  FileTextIcon,
  FileUpIcon,
  ListChecksIcon,
  Loader2Icon,
  PencilLineIcon,
  RefreshCwIcon,
  UserCheckIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { CvToolLoader } from "@/components/cv/cv-tool-loader"
import type { CargoOption, RegionOption } from "@/components/cv/cv-tool"
import { LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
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

  // Bloque principal en tinta: la forma recomendada de empezar según lo que la persona ya tiene.
  const hero = !profile ? (
    <HeroCard
      eyebrow={guestSaved ? "Borrador en este navegador" : "Sin cuenta, gratis"}
      title={guestSaved ? "Sigue con tu currículum" : "Crea tu currículum y descárgalo en PDF o Word"}
      detail="Tu borrador se cifra y se guarda en este navegador. Crea una cuenta cuando quieras tenerlo en cualquier dispositivo."
      primary={
        <Button asChild size="sm" className="min-h-11 rounded-full bg-brand px-5 text-[0.8125rem] font-semibold text-white hover:bg-brand/90">
          <Link href="/app/cv/editor">
            {guestSaved ? "Continuar editando" : "Abrir el editor"}
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      }
      secondary={
        <Link href="/registro?seguir=%2Fapp%2Fcv" className="inline-flex min-h-11 items-center px-2 text-[0.8125rem] font-medium text-foreground underline underline-offset-4 hover:no-underline">
          Crear cuenta gratis
        </Link>
      }
    />
  ) : !storeReady ? null : hasResume ? null : profileHasData ? (
    <HeroCard
      eyebrow={`Tu perfil ${levelsDone}/4 ya tiene datos`}
      paperName={profile.name}
      title="Arma tu CV con tu perfil en un clic"
      detail={`Usamos tu contacto${profile.workHistory?.length ? `, ${profile.workHistory.length} ${profile.workHistory.length === 1 ? "experiencia" : "experiencias"}` : ""}${profile.educationHistory?.length ? ` y ${profile.educationHistory.length} ${profile.educationHistory.length === 1 ? "estudio" : "estudios"}` : ""} para llenar el borrador. Después eliges entre 14 plantillas.`}
      primary={
        <Button
          type="button"
          size="sm"
          disabled={buildingFromProfile}
          onClick={() => void handleBuildCvFromProfile()}
          className="min-h-11 rounded-full bg-brand px-5 text-[0.8125rem] font-semibold text-white hover:bg-brand/90 disabled:opacity-100"
        >
          {buildingFromProfile && <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {buildingFromProfile ? "Armando borrador…" : "Armar mi CV"}
        </Button>
      }
    />
  ) : (
    <HeroCard
      eyebrow="Aún no tienes un CV guardado"
      paperName={profile.name}
      title="¿Ya tienes un currículum? Súbelo y lo mejoramos"
      detail="Importa tu PDF o Word y lo separamos en secciones editables. Si no tienes uno, empieza con preguntas guiadas o desde cero."
      primary={
        <Button asChild size="sm" className="min-h-11 rounded-full bg-brand px-5 text-[0.8125rem] font-semibold text-white hover:bg-brand/90">
          <Link href="/app/cv/editor?metodo=importar">
            <FileUpIcon className="size-4" aria-hidden="true" />
            Importar mi CV
          </Link>
        </Button>
      }
      secondary={
        <Link href="/app/cv/editor?metodo=ia" className="inline-flex min-h-11 items-center px-2 text-[0.8125rem] font-medium text-foreground underline underline-offset-4 hover:no-underline">
          No tengo uno
        </Link>
      }
    />
  )

  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceHeader
        section="Herramientas"
        title="Currículum"
        subtitle="14 plantillas, descarga en PDF o Word, conectado con tu radar de empleos"
      />

      <div className="p-4 sm:p-6 lg:px-10 lg:pt-1 lg:pb-12">
        {!profileReady ? (
          <LoadingRows rows={3} label="Cargando tu currículum" />
        ) : (
          <>
            <div className="space-y-10">
              {profile && !storeReady && <LoadingRows rows={1} label="Consultando currículum guardado" />}

              {hero}

              {/* Tus currículums: lo que ya creaste, justo debajo de la tarjeta principal */}
              {(storeReady || !profile) && (
                <section aria-labelledby="mis-cv-titulo">
                  <SectionTitle
                    id="mis-cv-titulo"
                    title="Tus currículums"
                    detail={hasResume || guestSaved ? "Ábrelo para editarlo, cambiar la plantilla o descargarlo en PDF o Word." : undefined}
                  />
                  <div className="mt-4">
                    {hasResume ? (
                      <section
                        aria-labelledby="estado-cv-titulo"
                        className="card-pop overflow-hidden"
                      >
                        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                          <div className="flex min-w-0 items-start gap-4">
                            {/* Miniatura de hoja: marca que hay un documento guardado */}
                            <span
                              aria-hidden="true"
                              className="hidden h-20 w-15 shrink-0 flex-col gap-1.5 rounded-md border border-black/[0.1] bg-[#FAFAF9] p-2 sm:flex"
                            >
                              <span className="h-1.5 w-8 rounded-full bg-foreground" />
                              <span className="h-1 w-full rounded-full bg-black/15" />
                              <span className="h-1 w-full rounded-full bg-black/15" />
                              <span className="h-1 w-3/4 rounded-full bg-black/15" />
                              <span className="mt-1 h-1 w-full rounded-full bg-black/10" />
                              <span className="h-1 w-2/3 rounded-full bg-black/10" />
                            </span>
                            <div className="min-w-0">
                              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                                <CheckIcon className="size-3.5" aria-hidden="true" />
                                Guardado en tu cuenta
                              </p>
                              <h2 id="estado-cv-titulo" className="display mt-1 text-[1.625rem] leading-tight text-foreground">
                                {profile?.name?.trim() || "Tu currículum"}
                              </h2>
                              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                                {[
                                  updatedLabel ? `Actualizado ${updatedLabel}` : "Recién guardado",
                                  resumeSummary.extractedYears !== null
                                    ? `${resumeSummary.extractedYears} ${resumeSummary.extractedYears === 1 ? "año" : "años"} de experiencia`
                                    : null,
                                  `${resumeSummary.extractedSkills.length} ${resumeSummary.extractedSkills.length === 1 ? "habilidad" : "habilidades"}`,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <Button asChild size="sm" className="min-h-10 rounded-lg px-4 text-xs">
                              <Link href="/app/cv/editor">
                                <FileTextIcon className="size-3.5" aria-hidden="true" />
                                Abrir en el editor
                              </Link>
                            </Button>
                            {profileHasData && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={buildingFromProfile}
                                onClick={() => void handleBuildCvFromProfile()}
                                className="min-h-10 rounded-lg px-3.5 text-xs"
                              >
                                {buildingFromProfile ? "Armando borrador…" : "Actualizar con mi perfil"}
                              </Button>
                            )}
                          </div>
                        </div>

                        {resumeSummary.extractedSkills.length > 0 && (
                          <div className="flex flex-col gap-3 border-t border-black/[0.07] bg-[#FAFAF9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                            <ul className="flex flex-wrap gap-1.5" aria-label="Habilidades detectadas en tu currículum">
                              {resumeSummary.extractedSkills.map((skill) => (
                                <li key={skill} className="rounded-md border border-black/[0.08] bg-background px-2 py-0.5 text-xs">
                                  {skill}
                                </li>
                              ))}
                            </ul>
                            {skillSync.added > 0 ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-10 shrink-0 rounded-lg bg-background text-xs"
                                disabled={syncingSkills}
                                onClick={() => void handleSyncRadarSkills()}
                              >
                                <RefreshCwIcon className={syncingSkills ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden="true" />
                                {syncingSkills ? "Sincronizando…" : `Sumar ${skillSync.added} al radar`}
                              </Button>
                            ) : (
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
                                Ya están en tu radar
                              </span>
                            )}
                          </div>
                        )}
                      </section>
                    ) : guestSaved ? (
                      <SavedDraftCard />
                    ) : (
                      <EmptyCvList />
                    )}
                  </div>
                </section>
              )}

              {syncMessage && (
                <p
                  role={syncMessage.kind === "error" ? "alert" : "status"}
                  className={
                    syncMessage.kind === "error"
                      ? "rounded-lg border border-destructive/40 px-3.5 py-2.5 text-xs text-destructive"
                      : "rounded-lg border bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                  }
                >
                  {syncMessage.text}
                </p>
              )}

              {(storeReady || !profile) && (
                <section aria-labelledby="como-partir-titulo">
                  <SectionTitle
                    id="como-partir-titulo"
                    title={hasResume || guestSaved ? "Crear otra versión" : "Otras formas de empezar"}
                    detail="Todas abren el mismo editor con vista previa en vivo."
                  />
                  <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                    {START_METHODS.map(({ id, href, title, description, icon: Icon }) => (
                      <li key={id} className="flex">
                        <StartCard href={href} title={title} description={description}>
                          <Icon className="size-5" aria-hidden="true" />
                        </StartCard>
                      </li>
                    ))}
                    {profile && !profileHasData && (
                      <li className="flex sm:col-span-3">
                        <StartCard
                          href="/app/perfil"
                          title={`Desde tu perfil · ${levelsDone}/4`}
                          description="Suma tu contacto e historial laboral y arma el CV en un clic."
                        >
                          <UserCheckIcon className="size-5" aria-hidden="true" />
                        </StartCard>
                      </li>
                    )}
                  </ul>
                </section>
              )}

              {/* Revisar un archivo: herramienta secundaria, al final y plegada hasta que se pide */}
              <section aria-labelledby="analizar-cv-titulo" className="card-pop overflow-hidden">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-black/[0.05] text-foreground" aria-hidden="true">
                      <FileSearchIcon className="size-[1.125rem]" />
                    </span>
                    <div className="min-w-0">
                      <h2 id="analizar-cv-titulo" className="text-sm font-semibold text-foreground">
                        Revisar un archivo antes de enviarlo
                      </h2>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
                        Sube un PDF o Word y revisamos que las secciones se lean bien, cómo están redactados tus logros y el sueldo oficial del grupo ocupacional según el INE.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-expanded={reviewOpen}
                    aria-controls="analizar-cv-panel"
                    onClick={() => setReviewOpen((open) => !open)}
                    className="min-h-10 shrink-0 rounded-full px-4 text-xs"
                  >
                    {reviewOpen ? "Ocultar" : "Revisar un archivo"}
                    <ChevronDownIcon
                      className={reviewOpen ? "size-3.5 rotate-180 transition-transform" : "size-3.5 transition-transform"}
                      aria-hidden="true"
                    />
                  </Button>
                </div>
                {reviewOpen && (
                  <div id="analizar-cv-panel" className="border-t border-black/[0.07] p-5 sm:p-6">
                    <div className="max-w-3xl">
                      <CvToolLoader cargos={cargos} regions={regions} />
                    </div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function SectionTitle({ id, title, detail }: { id: string; title: string; detail?: string }) {
  return (
    <div>
      <h2 id={id} className="text-base font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
    </div>
  )
}

/** Borrador de invitado guardado en este navegador. */
function SavedDraftCard() {
  return (
    <div className="card-pop flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <MiniSheet />
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Borrador en este navegador</p>
          <p className="display mt-0.5 text-[1.375rem] leading-tight text-foreground">Mi currículum</p>
          <p className="mt-1 text-xs text-muted-foreground">Crea una cuenta para tenerlo en cualquier dispositivo.</p>
        </div>
      </div>
      <Button asChild size="sm" className="min-h-10 shrink-0 rounded-full px-4 text-xs">
        <Link href="/app/cv/editor">
          <FileTextIcon className="size-3.5" aria-hidden="true" />
          Abrir en el editor
        </Link>
      </Button>
    </div>
  )
}

/** Sin currículums todavía: el lugar queda marcado para que se entienda dónde aparecerán. */
function EmptyCvList() {
  return (
    <div className="flex items-center gap-4 rounded-[1.25rem] border border-dashed border-black/15 p-5 sm:p-6 lg:rounded-[1.75rem]">
      <MiniSheet faded />
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">Aún no tienes currículums</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Los que crees aparecerán aquí, listos para editar o descargar en PDF o Word.
        </p>
      </div>
    </div>
  )
}

/** Miniatura de hoja de CV. */
function MiniSheet({ faded = false }: { faded?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        faded
          ? "flex h-16 w-12 shrink-0 flex-col gap-1.5 rounded-md border border-dashed border-black/20 p-2 opacity-60"
          : "flex h-16 w-12 shrink-0 flex-col gap-1.5 rounded-md border border-black/[0.1] bg-[#FAFAF9] p-2"
      }
    >
      <span className="h-1.5 w-6 rounded-full bg-foreground" />
      <span className="h-1 w-full rounded-full bg-black/15" />
      <span className="h-1 w-full rounded-full bg-black/15" />
      <span className="h-1 w-3/4 rounded-full bg-black/15" />
    </span>
  )
}

function HeroCard({
  eyebrow,
  title,
  detail,
  primary,
  secondary,
  paperName,
}: {
  eyebrow: string
  title: string
  detail: string
  primary: ReactNode
  secondary?: ReactNode
  paperName?: string
}) {
  return (
    <section aria-label={title} className="relative overflow-hidden rounded-[1.5rem] border border-foreground bg-[radial-gradient(120%_90%_at_85%_0%,#ffffff_0%,#f3f3f1_60%,#ececea_100%)] lg:rounded-[1.75rem] lg:border-transparent lg:bg-[radial-gradient(120%_120%_at_90%_0%,#fff0e3_0%,#ffffff_45%,#ffffff_100%)] text-foreground">
      <div className="relative z-10 p-5 sm:max-w-[60%] sm:p-7 sm:py-9">
        <p className="text-xs font-medium text-brand">{eyebrow}</p>
        <h2 className="display mt-2 text-[1.875rem] leading-[1.05] sm:text-[2.5rem]">{title}</h2>
        <p className="mt-2.5 max-w-md text-[0.8125rem] leading-relaxed text-foreground/75">{detail}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {primary}
          {secondary}
        </div>
      </div>
      <CvPaperStack name={paperName} />
    </section>
  )
}

/** Dos hojas de CV inclinadas a la derecha del bloque en tinta: muestran lo que se va a obtener. */
function CvPaperStack({ name }: { name?: string }) {
  const shownName = name?.trim() || "Tu nombre"
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-40 sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-[40%] lg:w-[34%]"
    >
      <div className="absolute top-3 left-1/2 w-52 -translate-x-1/2 rotate-[5deg] sm:top-8 sm:left-[18%] sm:w-[min(15rem,78%)] sm:translate-x-0">
        <div className="absolute inset-0 translate-x-3 -translate-y-2 rotate-[-8deg] rounded-xl border border-foreground bg-white" />
        <div className="relative aspect-[1/1.32] rounded-xl border border-foreground bg-white p-4 text-foreground shadow-[0_30px_60px_-28px_rgb(0_0_0/0.35)] sm:p-5">
          <p className="display truncate text-[1.125rem] leading-none sm:text-[1.5rem]">{shownName}</p>
          <div className="mt-2 h-1.5 w-2/3 rounded-full bg-black/15" />
          <div className="mt-4 h-px bg-black/10" />
          <p className="mt-3 text-[0.5rem] font-semibold tracking-wide text-black/50 sm:text-[0.5625rem]">EXPERIENCIA</p>
          {[0.9, 0.75, 0.82].map((w, i) => (
            <div key={i} className="mt-1.5 h-1 rounded-full bg-black/10" style={{ width: `${w * 100}%` }} />
          ))}
          <p className="mt-3 text-[0.5rem] font-semibold tracking-wide text-black/50 sm:text-[0.5625rem]">EDUCACIÓN</p>
          {[0.7, 0.55].map((w, i) => (
            <div key={i} className="mt-1.5 h-1 rounded-full bg-black/10" style={{ width: `${w * 100}%` }} />
          ))}
          <div className="mt-3 flex flex-wrap gap-1">
            {["Excel", "Atención", "SAP"].map((t) => (
              <span key={t} className="rounded bg-brand px-1.5 py-0.5 text-[0.5rem] font-medium text-white">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Una forma de empezar el CV: tarjeta propia con baldosa de color, título y flecha. */
function StartCard({
  href,
  title,
  description,
  children,
}: {
  href: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className="card-pop group flex w-full items-center gap-4 p-4 sm:flex-col sm:items-start sm:gap-0 sm:p-5"
    >
      <span className="tile size-12">{children}</span>
      <span className="min-w-0 flex-1 sm:mt-4">
        <span className="block text-[0.9375rem] font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span>
      </span>
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-foreground transition-colors group-hover:bg-foreground group-hover:text-background sm:mt-4">
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </span>
    </Link>
  )
}
