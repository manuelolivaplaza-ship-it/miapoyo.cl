"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookmarkCheckIcon,
  BookmarkIcon,
  CheckIcon,
  ClockIcon,
  MessagesSquareIcon,
  PlusIcon,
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
import {
  computeRadarCached,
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
import { NextStepsCard, type NextStep } from "./next-steps-card"
import { CompanyMark, MatchRing, OfferFlags, matchReason, offerPay } from "./offer-meta"
import { OnboardingWizard } from "./onboarding-wizard"
import {
  MobileGreeting,
  MobileNextStep,
  MobileOfferList,
  MobileSalaryCard,
  MobileSearchStats,
  MobileSkillGap,
} from "./summary-mobile"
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
    ? computeRadarCached({
        radar: effectiveRadar,
        offers: catalog.offers,
        applications: platform.applications,
        cargos,
        regions,
      })
    : null

  const activeInterviewApp = appsList.find((a) => a.status === "entrevista")
  const levelsDone = completedLevelsCount(profile)

  // Plan real de la persona. El perfil se mide igual que en «Perfil y cuenta»: niveles completados de 4.
  const checklist = [
    {
      id: "perfil-niveles",
      done: levelsDone >= 4,
      title: "Completa tu perfil",
      nextTitle: !profile.phone ? "Suma tu nombre y celular a tu perfil" : "Agrega tu historial laboral",
      detail:
        levelsDone >= 4
          ? "Los 4 niveles están completos."
          : `Vas en el nivel ${levelsDone} de 4. Con estos datos se arma tu CV y el asistente te responde con tu contexto.`,
      href: "/app/perfil",
      cta: levelsDone >= 4 ? "Editar perfil" : "Completar perfil",
    },
    {
      id: "cv",
      done: platform.resumeSummary.hasResume,
      title: "Ten tu currículum listo",
      nextTitle: "Arma tu currículum",
      detail: platform.resumeSummary.hasResume
        ? `${platform.resumeSummary.extractedSkills.length} habilidades sincronizadas con tu radar.`
        : "Importa tu PDF o Word, o parte desde una de las 14 plantillas.",
      href: "/app/cv/editor",
      cta: platform.resumeSummary.hasResume ? "Abrir CV" : "Crear mi CV",
    },
    {
      id: "postulacion",
      done: counts.postule + counts.entrevista + counts.oferta > 0,
      title: "Postula a tus primeras ofertas",
      nextTitle: "Postula a tu primera oferta",
      detail:
        totalTracked > 0
          ? `${totalTracked} ${totalTracked === 1 ? "oferta en tu tablero" : "ofertas en tu tablero"}. Márcalas como enviadas cuando postules.`
          : `Tienes ${radarData?.highMatchCount ?? 0} ofertas con calce alto esperando. Guardamos copia de los requisitos al postular.`,
      href: "/app/empleos",
      cta: "Ver ofertas",
    },
    {
      id: "entrevista",
      done: counts.entrevista > 0,
      title: "Ensaya tu entrevista",
      nextTitle: "Ensaya tu entrevista",
      detail: activeInterviewApp
        ? `Preguntas para ${activeInterviewApp.snapshot.title}, con retroalimentación en cada respuesta.`
        : "Preguntas reales para tu cargo, una a la vez, con retroalimentación.",
      href: activeInterviewApp
        ? `/app/asistente?modo=entrevista&cargo=${encodeURIComponent(
            activeInterviewApp.snapshot.cargoSlug ?? profile.cargo ?? "",
          )}&oferta=${encodeURIComponent(activeInterviewApp.offerId)}`
        : `/app/asistente${matchedCargo ? `?modo=entrevista&cargo=${encodeURIComponent(matchedCargo.slug)}` : ""}`,
      cta: "Practicar",
    },
  ]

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

  const topPicks = radarData?.dailySelection.slice(0, 3) ?? []
  const firstName = profile.name?.trim().split(/\s+/)[0]
  const stageHref = (etapa: string) => `/app/empleos?vista=tablero&etapa=${etapa}`
  const funnel = [
    { label: "Nuevas en tu radar", value: radarData?.unreviewed.length, hint: "Sin revisar todavía", href: "/app/empleos" },
    { label: "Calce alto", value: radarData?.highMatchCount, hint: "Coinciden con tu perfil", href: "/app/empleos" },
    { label: "Guardadas", value: counts.guardada, hint: "Para postular después", href: stageHref("guardada") },
    { label: "Postulaciones", value: counts.postule, hint: "Enviadas", href: stageHref("postule") },
    { label: "Entrevistas", value: counts.entrevista + counts.oferta, hint: counts.oferta > 0 ? `${counts.oferta} con oferta` : "En proceso", href: stageHref("entrevista") },
  ]
  const pipeline = [
    { label: "Guardadas", value: counts.guardada, color: "var(--app-orange)" },
    { label: "Postuladas", value: counts.postule, color: "var(--app-sky)" },
    { label: "Entrevistas", value: counts.entrevista, color: "var(--app-violet)" },
    { label: "Con oferta", value: counts.oferta, color: "var(--app-mint)" },
  ]
  const placeLabel = effectiveRadar.locationMode === "remoto" ? "Remoto" : regionLabel
  const pendingSteps: NextStep[] = checklist
    .map((c, i) => ({
      id: c.id as NextStep["id"],
      number: i + 1,
      title: c.nextTitle,
      detail: c.detail,
      cta: c.cta,
      href: c.href,
      done: c.done,
    }))
    .filter((c) => !c.done)

  return (
    <div className="flex flex-1 flex-col max-sm:bg-[#f4f4f3]">
      <h1 className="sr-only max-sm:hidden lg:hidden">Resumen de tu búsqueda: {primaryRole}</h1>

      {/* En escritorio, el resumen abre con saludo y el embudo de la búsqueda, como un panel de trabajo */}
      <WorkspaceHeader
        className="hidden lg:block"
        title={firstName ? `Hola, ${firstName}` : "Resumen"}
        subtitle={
          radarData
            ? `${radarData.unreviewed.length} ofertas nuevas para ${primaryRole} · ${effectiveRadar.locationMode === "remoto" ? "Remoto" : regionLabel}`
            : `Buscando ofertas para ${primaryRole}`
        }
        actions={
          <>
            <Link href="/app/asistente" className="app-pill">
              <MessagesSquareIcon className="size-4" aria-hidden="true" />
              Preguntar al asistente
            </Link>
            <Link href="/app/empleos" data-active="" className="app-pill">
              Ver todas las ofertas
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      <div className="p-4 sm:p-6 lg:p-10">
        {/* Escritorio: dos tarjetas de lectura rápida, el estado de tus postulaciones y el embudo de la búsqueda */}
        <div className="mb-6 hidden gap-5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-labelledby="estado-postulaciones" className="app-card flex flex-col p-7">
            <div className="flex items-start justify-between gap-3">
              <h2 id="estado-postulaciones" className="text-xl font-normal tracking-tight">
                Tus postulaciones
              </h2>
              <Link
                href="/app/empleos?vista=tablero"
                aria-label="Abrir el tablero de postulaciones"
                className="grid size-11 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-colors hover:bg-[var(--app-ink)] hover:text-white"
              >
                <ArrowUpRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <StageDonut
              segments={[
                { label: "Guardadas", value: counts.guardada, color: "var(--app-orange)" },
                { label: "Postuladas", value: counts.postule, color: "var(--app-sky)" },
                { label: "Entrevistas", value: counts.entrevista, color: "var(--app-violet)" },
                { label: "Con oferta", value: counts.oferta, color: "var(--app-mint)" },
              ]}
            />
          </section>

          <nav aria-labelledby="embudo-busqueda" className="app-card p-7">
            <h2 id="embudo-busqueda" className="text-xl font-normal tracking-tight">
              Embudo de tu búsqueda
            </h2>
            <ul className="mt-5 space-y-3.5">
              {funnel.map((step, i) => {
                const max = Math.max(1, ...funnel.map((s) => s.value ?? 0))
                const pct = step.value ? Math.max(6, (step.value / max) * 100) : 0
                return (
                  <li key={step.label}>
                    <Link href={step.href} className="group block rounded-2xl">
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-foreground">{step.label}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {step.value ?? "–"} <span className="hidden xl:inline">· {step.hint}</span>
                        </span>
                      </span>
                      <span className="mt-1.5 block h-6 overflow-hidden rounded-full bg-black/[0.06]" aria-hidden="true">
                        <span
                          className="bar-stripes bar-grow block h-full rounded-full transition-[filter] group-hover:brightness-110"
                          style={{ width: `${pct}%`, backgroundColor: FUNNEL_COLORS[i % FUNNEL_COLORS.length], ["--d" as string]: `${i * 70}ms` }}
                        />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>

        {/* Celular: saludo, el siguiente paso (protagonista) y las cifras de la búsqueda */}
        <div className="mb-8 space-y-6 sm:hidden">
          <MobileGreeting firstName={firstName} roleLabel={primaryRole} placeLabel={placeLabel} />
          <MobileNextStep steps={checklist.map((c) => ({ ...c, title: c.nextTitle }))} />
          <MobileSearchStats
            stats={[
              { value: radarData?.unreviewed.length, label: "Nuevas para ti", href: "/app/empleos" },
              { value: radarData?.highMatchCount, label: "Calce alto", href: "/app/empleos" },
              { value: totalTracked, label: "En tu tablero", href: "/app/empleos?vista=tablero" },
            ]}
            pipeline={pipeline}
          />
        </div>

        <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {/* Pasos que faltan: tarjeta alta deslizable. Primero en móvil; arriba a la derecha en escritorio */}
          <NextStepsCard
            steps={pendingSteps}
            total={checklist.length}
            topPick={topPicks[0]}
            picks={topPicks}
            onOpenMatch={setSelectedMatch}
            roleLabel={primaryRole}
            regionLabel={effectiveRadar.locationMode === "remoto" ? "Remoto" : regionLabel}
            className="hidden sm:col-start-1 sm:row-start-1 sm:block xl:col-start-2 xl:row-start-1"
          />

          <div className="min-w-0 space-y-6 sm:col-span-2 sm:row-start-2 xl:col-span-1 xl:col-start-1 xl:row-span-2 xl:row-start-1">
            {/* Alerta de seguimiento de 7 días cuando corresponde */}
            {radarData && radarData.followUpsDue.length > 0 && (
              <section
                aria-label="Seguimientos sugeridos"
                className="card-pop flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5 text-xs">
                  <ClockIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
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
                <Button asChild variant="outline" size="sm" className="min-h-9 shrink-0 rounded-lg bg-background text-xs">
                  <Link href="/app/empleos?vista=tablero&etapa=postule">Actualizar estado</Link>
                </Button>
              </section>
            )}

          {/* Ofertas priorizadas por el radar */}
          <section aria-labelledby="oportunidades-radar">
            <div className="mb-3 flex items-end justify-between gap-3 max-sm:items-baseline max-sm:px-1">
              <div>
                <h2 id="oportunidades-radar" className="text-[17px] font-medium tracking-[-0.01em] text-foreground sm:text-base sm:font-semibold sm:tracking-tight">
                  Mejores ofertas para ti hoy
                </h2>
                <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
                  Ordenadas por calce con tu cargo, tus herramientas y la fecha del aviso.
                </p>
              </div>
              {radarData && radarData.unreviewed.length > 0 && (
                <Link
                  href="/app/empleos"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1 text-[13px] text-muted-foreground hover:underline sm:min-h-9 sm:text-xs sm:font-medium sm:text-foreground"
                >
                  Ver las {radarData.unreviewed.length}
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            <div>
              {!catalog && !catalogError ? (
                <div className="card-pop p-5">
                  <LoadingRows rows={4} label="Consultando avisos vigentes" />
                </div>
              ) : catalogError ? (
                <div className="card-pop p-5">
                  <ErrorState
                    title="Catálogo temporalmente sin conexión"
                    description="Tus postulaciones guardadas y tu CV siguen disponibles."
                  />
                </div>
              ) : radarData && radarData.dailySelection.length > 0 ? (
                <>
                <MobileOfferList
                  matches={radarData.dailySelection}
                  savedIds={new Set(Object.keys(platform.applications))}
                  totalCount={radarData.unreviewed.length}
                  onApply={setSelectedMatch}
                  onSave={(match) =>
                    saveApplication({ offerId: match.offer.id, status: "guardada", snapshot: snapshotFromOffer(match.offer) })
                  }
                />
                <ul className="hidden space-y-3 sm:block lg:space-y-0 lg:divide-y lg:divide-black/[0.06] lg:overflow-hidden lg:rounded-[1.25rem] lg:border lg:border-black/[0.06] lg:bg-card lg:shadow-[inset_0_1px_0_#fff,0_1px_2px_rgb(0_0_0/0.04),0_14px_30px_-22px_rgb(0_0_0/0.28)]">
                  {radarData.dailySelection.map((match) => (
                    <OfferRow
                      key={match.offer.id}
                      match={match}
                      saved={Boolean(platform.applications[match.offer.id])}
                      onApply={() => setSelectedMatch(match)}
                    />
                  ))}
                </ul>
                </>
              ) : (
                <div className="card-pop p-6">
                  <EmptyState
                    title="No hay ofertas con tus filtros actuales"
                    description="Amplía la modalidad a remota o suma herramientas a tu búsqueda."
                    action={
                      <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg">
                        <Link href="/app/empleos?vista=preferencias">Ajustar búsqueda</Link>
                      </Button>
                    }
                  />
                </div>
              )}
            </div>
          </section>

          </div>

          {/* Columna derecha: herramientas que piden los avisos y datos de sueldo */}
          <div className="min-w-0 space-y-5 max-sm:space-y-6 sm:col-start-2 sm:row-start-1 xl:col-start-2 xl:row-start-2">
            {refMedian && refP25 && refP75 && matchedCargo && (
              <MobileSalaryCard
                roleLabel={matchedCargo.name}
                median={refMedian}
                p25={refP25}
                p75={refP75}
                scope={effectiveRadar.region ? regionLabel : "Chile"}
                href={`/sueldos/${matchedCargo.slug}`}
              />
            )}
            {radarData && (
              <MobileSkillGap skills={radarData.topMissingSkills} adding={addingSkill} onAdd={handleQuickAddSkill} />
            )}
            {radarData && radarData.topMissingSkills.length > 0 && (
              <section aria-labelledby="brecha-skills" className="card-pop hidden p-4 sm:block sm:p-5">
                <h2 id="brecha-skills" className="text-sm font-semibold text-foreground">
                  Lo que más piden estos avisos
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Se repiten en ofertas cercanas a tu búsqueda y no están en tu perfil. Si ya las manejas, súmalas y sube tu calce.
                </p>
                <ul className="mt-3 divide-y divide-black/[0.06]">
                  {radarData.topMissingSkills.map(({ label, count }) => (
                    <li key={label} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-[0.8125rem] font-medium text-foreground">{label}</p>
                          <p className="shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums">
                            {count} {count === 1 ? "aviso" : "avisos"}
                          </p>
                        </div>
                        <div className="mt-1.5 h-1 rounded-full bg-black/[0.06]" aria-hidden="true">
                          <div
                            className="h-full rounded-full bg-brand-bright"
                            style={{ width: `${Math.max(8, (count / Math.max(...radarData.topMissingSkills.map((x) => x.count))) * 100)}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={addingSkill === label}
                        onClick={() => handleQuickAddSkill(label)}
                        aria-label={`Agregar ${label} a mis habilidades`}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-black/[0.1] px-2.5 text-xs font-medium transition-colors hover:border-black/25 disabled:opacity-60"
                      >
                        <PlusIcon className="size-3.5" aria-hidden="true" />
                        {addingSkill === label ? "Agregando…" : "La manejo"}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {refMedian && refP25 && refP75 && matchedCargo && (
              <section aria-labelledby="sueldo-ref" className="card-pop hidden p-4 sm:block sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="sueldo-ref" className="text-sm font-semibold text-foreground">
                      Cuánto se gana como {matchedCargo.name.toLowerCase()}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Sueldo líquido mensual · {effectiveRadar.region ? regionLabel : "Chile"} · INE, ESI
                    </p>
                  </div>
                  <Link
                    href={`/sueldos/${matchedCargo.slug}`}
                    aria-label="Ver ficha completa de sueldos"
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </div>
                <p className="mt-3 text-[1.625rem] font-semibold tracking-tight tabular-nums">{formatCLP(refMedian)}</p>
                <div className="mt-3" aria-hidden="true">
                  <div className="relative h-2 rounded-full bg-black/[0.06]">
                    <div className="absolute inset-y-0 left-1/4 right-1/4 rounded-full bg-black/20" />
                    <div className="absolute -top-1 left-1/2 h-4 w-0.5 -translate-x-1/2 rounded-full bg-brand" />
                  </div>
                </div>
                <div className="mt-2 flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                  <span>25 %: {formatCLP(refP25)}</span>
                  <span>75 %: {formatCLP(refP75)}</span>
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

function OfferRow({ match, saved, onApply }: { match: RadarMatch; saved: boolean; onApply: () => void }) {
  const { offer, score, freshnessLabel, isFresh } = match
  const pay = offerPay(match)
  return (
    <li className="card-pop flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5 lg:items-center lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:px-5 lg:py-4 lg:transition-colors lg:hover:bg-black/[0.018]">
      <CompanyMark name={offer.company} className="hidden sm:inline-flex" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{offer.company || "Empresa verificada"}</span>
          <span aria-hidden="true">·</span>
          <span className={isFresh ? "font-medium text-foreground" : ""}>{freshnessLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{offer.modality ? modalityLabels[offer.modality] : "Modalidad no informada"}</span>
        </div>
        <h3 className="mt-1 line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-foreground">{offer.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          <CheckIcon className="mr-1 inline size-3 -translate-y-px text-foreground" aria-hidden="true" />
          {matchReason(match)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className={pay.foreign || offer.salary ? "font-medium text-foreground" : "text-muted-foreground"}>
            {pay.primary}
          </span>
          {pay.secondary && <span className="text-muted-foreground">{pay.secondary}</span>}
          <OfferFlags match={match} />
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-start lg:flex-row lg:items-center lg:gap-3">
        <MatchRing score={score} />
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
            aria-label={saved ? `${offer.title}: guardada en tu tablero` : `Guardar ${offer.title}`}
            aria-pressed={saved}
            className="size-10 rounded-lg p-0"
          >
            {saved ? (
              <BookmarkCheckIcon className="size-4 text-foreground" aria-hidden="true" />
            ) : (
              <BookmarkIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
          </Button>
          <Button type="button" size="sm" onClick={onApply} className="min-h-10 rounded-lg px-4 text-xs lg:min-h-9 lg:border lg:border-black/[0.12] lg:bg-background lg:text-foreground lg:hover:bg-black/[0.04]">
            Postular
          </Button>
        </div>
      </div>
    </li>
  )
}

/** Colores del embudo, en el orden de sus barras. */
const FUNNEL_COLORS = ["var(--app-violet)", "var(--app-rose)", "var(--app-orange)", "var(--app-sky)", "var(--app-mint)"]

/** Dona con las postulaciones por etapa; cada tramo deja un pequeño respiro con el siguiente. */
function StageDonut({ segments }: { segments: Array<{ label: string; value: number; color: string }> }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const gap = total > 0 && segments.filter((s) => s.value > 0).length > 1 ? 1.2 : 0
  // Cada tramo empieza donde terminó el anterior, partiendo arriba (desfase 25 en un círculo de 100).
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s, i, list) => {
      const before = list.slice(0, i).reduce((sum, prev) => sum + (prev.value / total) * 100, 0)
      const pct = (s.value / total) * 100
      return { ...s, dash: Math.max(0.5, pct - gap), offset: 25 - before }
    })

  return (
    <div className="mt-3 flex flex-1 flex-col items-center">
      <div className="relative">
        <svg viewBox="0 0 42 42" className="size-44" role="img" aria-label={`${total} ofertas en tu tablero`}>
          <circle cx="21" cy="21" r="15.915" fill="none" stroke="rgb(0 0 0 / 0.06)" strokeWidth="6" />
          {arcs.map((a) => (
            <circle
              key={a.label}
              cx="21"
              cy="21"
              r="15.915"
              fill="none"
              stroke={a.color}
              strokeWidth="6"
              strokeDasharray={`${a.dash} ${100 - a.dash}`}
              strokeDashoffset={a.offset}
            />
          ))}
        </svg>
        <span className="absolute inset-0 grid place-items-center text-center">
          <span>
            <span className="block text-[2rem] leading-none font-light tracking-tight tabular-nums">{total}</span>
            <span className="mt-1 block text-[0.6875rem] text-muted-foreground">en tu tablero</span>
          </span>
        </span>
      </div>
      {total === 0 ? (
        <p className="mt-4 max-w-[16rem] text-center text-xs leading-relaxed text-muted-foreground">
          Guarda o marca ofertas como postuladas y verás aquí en qué etapa va cada una.
        </p>
      ) : null}
      <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label}: <span className="tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
