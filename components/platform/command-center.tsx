"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleIcon,
  ClockIcon,
  PlusIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { EmptyState, ErrorState, LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { completedLevelsCount } from "@/lib/account/levels"
import { updateAccountProfile } from "@/lib/account/session"
import { useProfile } from "@/lib/alerts/use-local"
import { formatCLP } from "@/lib/format"
import { useCatalog } from "@/lib/jobs/catalog-client"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import {
  computeRadar,
  effectiveRadarPreferences,
  snapshotFromOffer,
  type CargoRefOption,
  type RadarMatch,
  type RegionRefOption,
} from "@/lib/jobs/radar"
import { modalityLabels } from "@/lib/jobs/types"
import { saveApplication, usePlatformStore } from "@/lib/platform/client-store"
import { defaultRadarPreferences } from "@/lib/platform/types"
import { ApplyCopilotSheet } from "./apply-copilot"
import { OnboardingWizard } from "./onboarding-wizard"
import { WorkspaceHeader } from "./workspace-header"

export function CommandCenter({
  cargos,
  regions,
}: {
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
}) {
  const { profile } = useProfile()
  const platform = usePlatformStore()
  const { catalog, error: catalogError } = useCatalog()
  const [selectedMatch, setSelectedMatch] = useState<RadarMatch | null>(null)
  const [addingSkill, setAddingSkill] = useState<string | null>(null)

  if (!profile) return null

  const effectiveRadar = effectiveRadarPreferences(
    profile,
    platform.resumeSummary.extractedSkills,
    platform.resumeSummary.extractedYears,
    cargos,
  )
  const needsOnboarding = !profile.onboardingCompleted && effectiveRadar.roles.length === 0

  if (needsOnboarding) {
    return <OnboardingWizard profile={profile} cargos={cargos} regions={regions} />
  }

  const appsList = Object.values(platform.applications)
  const counts = {
    guardada: appsList.filter((a) => a.status === "guardada").length,
    postule: appsList.filter((a) => a.status === "postule").length,
    entrevista: appsList.filter((a) => a.status === "entrevista").length,
    oferta: appsList.filter((a) => a.status === "oferta").length,
  }
  const totalTracked = counts.guardada + counts.postule + counts.entrevista + counts.oferta

  const primaryRole = effectiveRadar.roles[0] ?? "Cargo objetivo"
  const matchedCargo = cargos.find(
    (c) => c.slug === profile.cargo || c.name.toLowerCase() === primaryRole.toLowerCase(),
  )
  const regionLabel = effectiveRadar.region
    ? (regions.find((r) => r.slug === effectiveRadar.region)?.name ?? effectiveRadar.region)
    : "Todo Chile"

  const regionalRef = matchedCargo && effectiveRadar.region ? matchedCargo.byRegion[effectiveRadar.region] : null
  const refMedian = regionalRef?.p50 ?? matchedCargo?.nationalP50 ?? null
  const refP25 = regionalRef?.p50 ? regionalRef.p25 : (matchedCargo?.nationalP25 ?? null)
  const refP75 = regionalRef?.p50 ? (regionalRef.p75 ?? null) : (matchedCargo?.nationalP75 ?? null)

  const radarData = catalog
    ? computeRadar({
        radar: effectiveRadar,
        offers: catalog.offers,
        applications: platform.applications,
        cargos,
        regions,
      })
    : null

  const activeInterviewApp = appsList.find((a) => a.status === "entrevista")

  const profileDoneCount = completedLevelsCount(profile)

  // Pasos reales de preparación del usuario
  const checklist = [
    {
      id: "perfil-niveles",
      done: profileDoneCount >= 4,
      title: `Completar perfil progresivo (${profileDoneCount}/4)`,
      detail:
        profileDoneCount >= 4
          ? "Contacto, especialidad e historial conectados"
          : !profile.phone
            ? "Suma tu celular, especialidad e historial para CV e IA"
            : "Agrega tu historial laboral para nutrir tu CV y Asistente",
      href: "/app/perfil",
      cta: profileDoneCount >= 4 ? "Editar" : "Completar",
    },
    {
      id: "cv",
      done: platform.resumeSummary.hasResume,
      title: "Currículum guardado y conectado",
      detail: platform.resumeSummary.hasResume
        ? `${platform.resumeSummary.extractedSkills.length} habilidades sincronizadas`
        : "Importa un PDF/Word o usa una plantilla",
      href: "/app/cv",
      cta: platform.resumeSummary.hasResume ? "Abrir CV" : "Completar",
    },
    {
      id: "postulacion",
      done: counts.postule + counts.entrevista + counts.oferta > 0,
      title: "Registrar primeras postulaciones",
      detail:
        totalTracked > 0
          ? `${totalTracked} ${totalTracked === 1 ? "oferta en tu tablero" : "ofertas en tu tablero"}`
          : "Guarda tus favoritas con copia de requisitos",
      href: "/app/empleos",
      cta: "Ir al radar",
    },
    {
      id: "entrevista",
      done: counts.entrevista > 0,
      title: "Ensayar entrevista para tu cargo",
      detail: activeInterviewApp
        ? `Lista para ${activeInterviewApp.snapshot.title}`
        : "Preguntas reales con retroalimentación paso a paso",
      href: activeInterviewApp
        ? `/app/asistente?modo=entrevista&cargo=${encodeURIComponent(
            activeInterviewApp.snapshot.cargoSlug ?? profile.cargo ?? "",
          )}&oferta=${encodeURIComponent(activeInterviewApp.offerId)}`
        : `/app/asistente${matchedCargo ? `?modo=entrevista&cargo=${encodeURIComponent(matchedCargo.slug)}` : ""}`,
      cta: "Practicar",
    },
  ]
  const completedSteps = checklist.filter((c) => c.done).length

  async function handleQuickAddSkill(skill: string) {
    if (addingSkill) return
    setAddingSkill(skill)
    try {
      const base = { ...defaultRadarPreferences(), ...(profile?.radar ?? effectiveRadar) }
      if (!base.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
        await updateAccountProfile({
          radar: { ...base, skills: [...base.skills, skill].slice(0, 30) },
        })
      }
    } finally {
      setAddingSkill(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceHeader
        section="Búsqueda activa"
        title={primaryRole}
        subtitle={`${effectiveRadar.locationMode === "remoto" ? "Modalidad remota" : regionLabel} · ${effectiveRadar.skills.length} habilidades en radar`}
        actions={
          <>
            <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg text-xs">
              <Link href="/app/empleos?vista=preferencias">
                <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                Preferencias
              </Link>
            </Button>
            <Button asChild size="sm" className="min-h-9 rounded-lg px-3.5 text-xs">
              <Link href="/app/empleos">
                Abrir radar
                {radarData ? ` (${radarData.unreviewed.length})` : ""}
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </>
        }
      />

      <div className="space-y-6 p-4 sm:p-6 lg:p-7">
        {/* Franja superior de métricas verificables (1 contenedor estructurado con divisiones de 1px) */}
        <section
          aria-label="Indicadores de tu búsqueda"
          className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border border-black/[0.08] bg-background lg:grid-cols-4 lg:divide-y-0"
        >
          <div className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Ofertas compatibles</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {radarData ? radarData.unreviewed.length : "0"}
              </p>
              <Link href="/app/empleos" className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
                Revisar
              </Link>
            </div>
            <p className="mt-1 text-[0.6875rem] text-muted-foreground">
              {radarData && radarData.highMatchCount > 0
                ? `${radarData.highMatchCount} con calce directo`
                : "Fuentes autorizadas activas"}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">En seguimiento</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{totalTracked}</p>
              <Link href="/app/empleos?vista=tablero" className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
                Tablero
              </Link>
            </div>
            <p className="mt-1 truncate text-[0.6875rem] text-muted-foreground tabular-nums">
              {counts.guardada} {counts.guardada === 1 ? "guardada" : "guardadas"} · {counts.postule}{" "}
              {counts.postule === 1 ? "enviada" : "enviadas"} · {counts.entrevista} entrev.
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs text-muted-foreground">Mediana líquida INE</p>
              {matchedCargo && (
                <Link
                  href={`/sueldos/${matchedCargo.slug}`}
                  className="inline-flex items-center gap-0.5 text-[0.6875rem] text-muted-foreground hover:text-foreground"
                >
                  Ficha
                  <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {refMedian ? formatCLP(refMedian) : "Sin dato"}
            </p>
            <p className="mt-1 truncate text-[0.6875rem] text-muted-foreground tabular-nums">
              {refP25 && refP75
                ? `Rango ${formatCLP(refP25)} a ${formatCLP(refP75)}`
                : matchedCargo
                  ? `Grupo ${matchedCargo.groupName}`
                  : "Elige un cargo en tu perfil"}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">Preparación del perfil</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {completedSteps}/{checklist.length}
              </p>
              <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                {Math.round((completedSteps / checklist.length) * 100)}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                className="h-full rounded-full bg-foreground transition-all"
                style={{ width: `${(completedSteps / checklist.length) * 100}%` }}
              />
            </div>
          </div>
        </section>

        {/* Alerta de seguimiento de 7 días cuando corresponde */}
        {radarData && radarData.followUpsDue.length > 0 && (
          <section
            aria-label="Seguimientos sugeridos"
            className="flex flex-col gap-3 rounded-xl border border-foreground/20 bg-[#FAFAFA] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5 text-xs">
              <ClockIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
              <p>
                <strong className="font-semibold">
                  {radarData.followUpsDue.length}{" "}
                  {radarData.followUpsDue.length === 1 ? "postulación cumplió" : "postulaciones cumplieron"} 7 días:
                </strong>{" "}
                <span className="text-muted-foreground">
                  revisa si hubo respuesta en {radarData.followUpsDue[0].snapshot.title}.
                </span>
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="min-h-8 shrink-0 rounded-lg bg-background text-xs">
              <Link href="/app/empleos?vista=tablero&etapa=postule">Actualizar estado</Link>
            </Button>
          </section>
        )}

        {/* Área de trabajo de dos columnas */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          {/* Columna izquierda: Tabla/Lista densa de oportunidades */}
          <section
            aria-labelledby="oportunidades-radar"
            className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
          >
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.07] px-4 py-3.5 sm:px-5">
              <div>
                <h2 id="oportunidades-radar" className="text-sm font-semibold text-foreground">
                  Oportunidades sugeridas por tu radar
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ordenadas por coincidencia de cargo, herramientas en común y fecha.
                </p>
              </div>
              {radarData && radarData.unreviewed.length > 0 && (
                <Link
                  href="/app/empleos"
                  className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                >
                  Ver todas ({radarData.unreviewed.length})
                </Link>
              )}
            </div>

            {!catalog && !catalogError ? (
              <div className="p-5">
                <LoadingRows rows={4} label="Consultando avisos vigentes" />
              </div>
            ) : catalogError ? (
              <div className="p-5">
                <ErrorState
                  title="Catálogo temporalmente sin conexión"
                  description="Tus postulaciones guardadas y tu CV siguen disponibles."
                />
              </div>
            ) : radarData && radarData.dailySelection.length > 0 ? (
              <ul className="divide-y divide-black/[0.06]">
                {radarData.dailySelection.map((match) => {
                  const { offer, score, freshnessLabel, isFresh, presentSkills, ineSalary } = match
                  const saved = platform.applications[offer.id]
                  const initial = (offer.company?.trim()?.[0] || "E").toUpperCase()
                  return (
                    <li
                      key={offer.id}
                      className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 hidden size-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-[#F6F6F5] text-xs font-semibold text-foreground sm:inline-flex"
                        >
                          {initial}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{offer.company || "Empresa verificada"}</span>
                            <span>·</span>
                            <span className={isFresh ? "font-medium text-foreground" : ""}>{freshnessLabel}</span>
                            <span>·</span>
                            <span>{offer.modality ? modalityLabels[offer.modality] : "Remoto"}</span>
                          </div>
                          <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                            {offer.title}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                            {offer.salary ? (
                              <span className="font-medium text-foreground">{salaryLabel(offer.salary)}</span>
                            ) : ineSalary ? (
                              <span>Ref. INE: {formatCLP(ineSalary.p50)}</span>
                            ) : null}
                            {presentSkills.slice(0, 3).map((s) => (
                              <span key={s} className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                        <span className="rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2 py-1 text-xs font-semibold tabular-nums">
                          {score}%
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              saveApplication({
                                offerId: offer.id,
                                status: "guardada",
                                snapshot: snapshotFromOffer(offer),
                              })
                            }
                            aria-label={saved ? "Guardada en tablero" : `Guardar ${offer.title}`}
                            className="min-h-9 rounded-lg px-2.5 text-xs"
                          >
                            {saved ? (
                              <CheckCircle2Icon className="size-4 text-foreground" aria-hidden="true" />
                            ) : (
                              <BookmarkIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedMatch(match)}
                            className="min-h-9 rounded-lg bg-background px-3 text-xs"
                          >
                            Preparar
                          </Button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="p-6">
                <EmptyState
                  title="No encontramos ofertas con tus filtros actuales"
                  description="Amplía la modalidad a remota o revisa tus preferencias de búsqueda."
                  action={
                    <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg">
                      <Link href="/app/empleos?vista=preferencias">Ajustar preferencias</Link>
                    </Button>
                  }
                />
              </div>
            )}
          </section>

          {/* Columna derecha: Ruta de acción + Habilidades demandadas */}
          <div className="space-y-5">
            <section
              aria-labelledby="ruta-busqueda"
              className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
            >
              <div className="border-b border-black/[0.07] px-4 py-3.5 sm:px-5">
                <h2 id="ruta-busqueda" className="text-sm font-semibold text-foreground">
                  Plan de búsqueda
                </h2>
                <p className="text-xs text-muted-foreground">Avanza paso a paso desde el perfil hasta la entrevista.</p>
              </div>
              <ul className="divide-y divide-black/[0.06]">
                {checklist.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="flex min-w-0 items-start gap-2.5">
                      {item.done ? (
                        <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                          <CheckIcon className="size-2.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <CircleIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium leading-snug text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">{item.detail}</p>
                      </div>
                    </div>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-8 shrink-0 items-center rounded-md border border-black/[0.08] px-2.5 text-xs font-medium hover:bg-muted"
                    >
                      {item.cta}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {radarData && radarData.topMissingSkills.length > 0 && (
              <section
                aria-labelledby="brecha-skills"
                className="rounded-xl border border-black/[0.08] bg-background p-4 sm:p-5"
              >
                <h2 id="brecha-skills" className="text-sm font-semibold text-foreground">
                  Herramientas frecuentes en estos avisos
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Aparecen repetidas en ofertas cercanas a tu búsqueda y no están en tu perfil. Súmalas con un clic si ya las manejas:
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {radarData.topMissingSkills.map(({ label, count }) => (
                    <button
                      key={label}
                      type="button"
                      disabled={addingSkill === label}
                      onClick={() => handleQuickAddSkill(label)}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-black/10 bg-[#FAFAFA] px-2.5 text-xs transition-colors hover:border-foreground hover:bg-muted"
                    >
                      <PlusIcon className="size-3" aria-hidden="true" />
                      <span className="font-medium text-foreground">{label}</span>
                      <span className="text-[0.6875rem] text-muted-foreground tabular-nums">({count})</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <ApplyCopilotSheet
        match={selectedMatch}
        profile={profile}
        open={selectedMatch !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedMatch(null)
        }}
      />
    </div>
  )
}
