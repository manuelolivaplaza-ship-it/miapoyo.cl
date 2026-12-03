"use client"

import {
  ArrowRightIcon,
  CheckIcon,
  FileTextIcon,
  FileUpIcon,
  ListChecksIcon,
  PencilLineIcon,
  RefreshCwIcon,
  UserCheckIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { CvToolLoader } from "@/components/cv/cv-tool-loader"
import type { CargoOption, RegionOption } from "@/components/cv/cv-tool"
import { LoadingRows } from "@/components/site/states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { currentLevel } from "@/lib/account/levels"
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
    id: "manual",
    href: "/app/cv/editor?metodo=manual",
    title: "Desde cero",
    description: "Abre el editor con las secciones listas y revisa en vivo cómo queda cada página.",
    cta: "Abrir hoja en blanco",
    icon: PencilLineIcon,
  },
  {
    id: "ia",
    href: "/app/cv/editor?metodo=ia",
    title: "Con preguntas guiadas",
    description: "Responde siete preguntas estructuradas y organiza un currículum editable.",
    cta: "Empezar con preguntas",
    icon: ListChecksIcon,
  },
  {
    id: "importar",
    href: "/app/cv/editor?metodo=importar",
    title: "Importar PDF o Word",
    description: "Sube tu archivo actual para extraer sus secciones y editarlo en el navegador.",
    cta: "Importar archivo",
    icon: FileUpIcon,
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
  const level = currentLevel(profile)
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
        text: `Agregamos ${skillSync.added} ${skillSync.added === 1 ? "habilidad" : "habilidades"} a tu Radar de empleos.`,
      })
    } catch (error) {
      setSyncMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos sincronizar tus habilidades con el Radar.",
      })
    } finally {
      setSyncingSkills(false)
    }
  }

  return (
    <Tabs defaultValue="cv" className="flex flex-1 flex-col gap-0">
      <WorkspaceHeader
        section="Herramientas"
        title="Currículum"
        subtitle="14 plantillas exportables en PDF o Word y conectadas con tu Radar"
        actions={
          <TabsList className="no-scrollbar h-9 max-w-full justify-start overflow-x-auto rounded-lg bg-muted/70 p-0.5">
            <TabsTrigger value="cv" className="h-8 rounded-md px-3 text-xs">
              Editor y versión activa
            </TabsTrigger>
            <TabsTrigger value="analizar" className="h-8 rounded-md px-3 text-xs">
              Analizar PDF o Word
            </TabsTrigger>
          </TabsList>
        }
      />

      <div className="p-4 sm:p-6 lg:p-7">
        {!profileReady ? (
          <LoadingRows rows={3} label="Cargando tu currículum" />
        ) : (
          <>
            <TabsContent value="cv" className="mt-0 space-y-6">
              {profile ? (
                <section
                  aria-labelledby="puente-perfil-cv"
                  className="flex flex-col gap-3.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-black/[0.08] bg-background">
                      <UserCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 id="puente-perfil-cv" className="text-xs font-semibold text-foreground sm:text-sm">
                        {profileHasData
                          ? `Datos de tu perfil listos para usar (Nivel ${level} de 4)`
                          : "Completa tu perfil para autocompletar tu currículum"}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {profileHasData
                          ? `Incluye tu contacto${profile.workHistory?.length ? `, ${profile.workHistory.length} ${profile.workHistory.length === 1 ? "experiencia laboral" : "experiencias laborales"}` : ""}${profile.educationHistory?.length ? ` y ${profile.educationHistory.length} ${profile.educationHistory.length === 1 ? "estudio" : "estudios"}` : ""}. También personaliza al Asistente IA.`
                          : "Agrega tu teléfono, especialidad e historial laboral en tu Perfil para rellenar tu CV en un clic."}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {profileHasData ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={resumeSummary.hasResume ? "outline" : "default"}
                        disabled={buildingFromProfile}
                        onClick={() => void handleBuildCvFromProfile()}
                        className="min-h-9 rounded-lg px-3.5 text-xs"
                      >
                        {buildingFromProfile
                          ? "Armando borrador…"
                          : resumeSummary.hasResume
                            ? "Actualizar CV con mi perfil"
                            : "Armar CV con mi perfil"}
                      </Button>
                    ) : null}
                    <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg bg-background px-3 text-xs">
                      <Link href="/app/perfil">Editar perfil</Link>
                    </Button>
                  </div>
                </section>
              ) : (
                <section
                  aria-labelledby="estado-cv-invitado"
                  className="flex flex-col gap-3.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-black/[0.08] bg-background">
                      <FileTextIcon className="size-4 text-foreground" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 id="estado-cv-invitado" className="text-xs font-semibold text-foreground sm:text-sm">
                        {guestSaved
                          ? "Tienes un currículum guardado en este navegador"
                          : "Crea y exporta tu currículum sin cuenta"}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Tu borrador se cifra y guarda localmente en este navegador. Puedes exportar en PDF o Word gratis y crear una cuenta cuando quieras sincronizarlo.
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button asChild size="sm" className="min-h-9 rounded-lg px-3.5 text-xs">
                      <Link href="/app/cv/editor">
                        {guestSaved ? "Continuar editando" : "Abrir editor"}
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg bg-background px-3 text-xs">
                      <Link href="/registro?seguir=%2Fapp%2Fcv">Crear cuenta gratis</Link>
                    </Button>
                  </div>
                </section>
              )}

              {profile && (
              <section
                aria-labelledby="estado-cv-titulo"
                className="rounded-xl border border-black/[0.08] bg-background p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 id="estado-cv-titulo" className="text-sm font-semibold text-foreground">
                      Estado en tu cuenta
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Tu currículum se sincroniza al presionar «Guardar en mi cuenta» dentro del editor.
                    </p>
                  </div>
                  {storeReady && (
                    <Badge variant={resumeSummary.hasResume ? "default" : "outline"} className="h-6 rounded-md px-2.5 text-xs">
                      {resumeSummary.hasResume ? "Sincronizado" : "Sin CV guardado"}
                    </Badge>
                  )}
                </div>

                {!storeReady ? (
                  <div className="mt-4">
                    <LoadingRows rows={1} label="Consultando currículum guardado" />
                  </div>
                ) : resumeSummary.hasResume ? (
                  <div className="mt-5 space-y-5">
                    <div className="grid divide-y overflow-hidden rounded-lg border border-black/[0.07] bg-[#FAFAFA] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="p-3.5">
                        <p className="text-[0.6875rem] text-muted-foreground">Última actualización</p>
                        <p className="mt-0.5 text-xs font-semibold text-foreground">{updatedLabel ?? "Recién guardado"}</p>
                      </div>
                      <div className="p-3.5">
                        <p className="text-[0.6875rem] text-muted-foreground">Experiencia estimada</p>
                        <p className="mt-0.5 text-xs font-semibold text-foreground tabular-nums">
                          {resumeSummary.extractedYears !== null
                            ? `${resumeSummary.extractedYears} ${resumeSummary.extractedYears === 1 ? "año" : "años"}`
                            : "Sin calcular aún"}
                        </p>
                      </div>
                      <div className="p-3.5">
                        <p className="text-[0.6875rem] text-muted-foreground">Habilidades detectadas</p>
                        <p className="mt-0.5 text-xs font-semibold text-foreground tabular-nums">
                          {resumeSummary.extractedSkills.length}{" "}
                          {resumeSummary.extractedSkills.length === 1 ? "habilidad" : "habilidades"}
                        </p>
                      </div>
                    </div>

                    {resumeSummary.extractedSkills.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Habilidades extraídas</p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Habilidades detectadas en tu currículum">
                          {resumeSummary.extractedSkills.map((skill) => (
                            <li key={skill} className="rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2 py-0.5 text-xs">
                              {skill}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button asChild size="sm" className="min-h-9 rounded-lg px-4 text-xs">
                        <Link href="/app/cv/editor">
                          <FileTextIcon className="size-3.5" aria-hidden="true" />
                          Abrir en el editor
                        </Link>
                      </Button>

                      {resumeSummary.extractedSkills.length > 0 && skillSync.added > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-9 rounded-lg text-xs"
                          disabled={syncingSkills}
                          onClick={() => void handleSyncRadarSkills()}
                        >
                          <RefreshCwIcon className={syncingSkills ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden="true" />
                          {syncingSkills ? "Sincronizando…" : `Sumar al Radar (+${skillSync.added})`}
                        </Button>
                      )}

                      {resumeSummary.extractedSkills.length > 0 && skillSync.added === 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
                          Sincronizadas con tu Radar
                        </span>
                      )}
                    </div>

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
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-3 rounded-lg border border-dashed border-black/15 bg-[#FAFAFA] p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Aún no guardas un currículum en tu cuenta</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Elige cualquiera de las opciones de abajo para crear o importar tu primer CV.
                      </p>
                    </div>
                    <Button asChild size="sm" className="min-h-9 shrink-0 rounded-lg px-4 text-xs">
                      <Link href="/app/cv/editor">
                        Abrir editor
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                )}
              </section>
              )}

              <section aria-labelledby="como-partir-titulo" className="space-y-3">
                <div>
                  <h2 id="como-partir-titulo" className="text-sm font-semibold text-foreground">
                    Formas de iniciar o importar un borrador
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Los tres métodos cargan el mismo editor con vista previa en tiempo real.
                  </p>
                </div>

                <ul className="grid gap-4 md:grid-cols-3">
                  {START_METHODS.map(({ id, href, title, description, cta, icon: Icon }) => (
                    <li key={id}>
                      <Link
                        href={href}
                        className="group flex h-full flex-col rounded-xl border border-black/[0.08] bg-background p-4 transition-colors hover:border-foreground/30 sm:p-5"
                      >
                        <span className="grid size-9 place-items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] text-foreground">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <h3 className="mt-3.5 text-sm font-semibold text-foreground">{title}</h3>
                        <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
                        <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-foreground">
                          {cta}
                          <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </TabsContent>

            <TabsContent value="analizar" className="mt-0">
              <section
                aria-labelledby="analizar-cv-titulo"
                className="rounded-xl border border-black/[0.08] bg-background p-5 sm:p-6"
              >
                <div className="max-w-2xl">
                  <h2 id="analizar-cv-titulo" className="text-sm font-semibold text-foreground">
                    Revisa un archivo PDF o Word contra un cargo
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Verifica legibilidad de secciones, redacción de logros y el sueldo oficial del grupo ocupacional según el INE antes de enviarlo.
                  </p>
                </div>
                <div className="mt-5 max-w-3xl">
                  <CvToolLoader cargos={cargos} regions={regions} />
                </div>
              </section>
            </TabsContent>
          </>
        )}
      </div>
    </Tabs>
  )
}
