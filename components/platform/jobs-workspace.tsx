"use client"

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  ArrowRightIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  Building2Icon,
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  EyeOffIcon,
  GlobeIcon,
  GripVerticalIcon,
  LaptopIcon,
  MessagesSquareIcon,
  PlusIcon,
  SearchIcon,
  TargetIcon,
  Trash2Icon,
  UserIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useId, useMemo, useState } from "react"
import { EmptyState, ErrorState, LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { updateAccountProfile } from "@/lib/account/session"
import { useProfile } from "@/lib/alerts/use-local"
import { formatCLP } from "@/lib/format"
import { useCatalog } from "@/lib/jobs/catalog-client"
import { type CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { normalizeText } from "@/lib/jobs/match"
import {
  exportKanbanCsv,
  moveLocalKanbanItem,
  removeLocalKanbanItem,
  upsertLocalKanbanItem,
  useLocalKanban,
  type LocalKanbanItem,
} from "@/lib/jobs/personal-store"
import {
  computeRadar,
  effectiveRadarPreferences,
  snapshotFromOffer,
  type CargoRefOption,
  type RadarMatch,
  type RegionRefOption,
} from "@/lib/jobs/radar"
import { filterJobs } from "@/lib/jobs/search-ranking"
import { modalityLabels } from "@/lib/jobs/types"
import { removeApplication, saveApplication, usePlatformStore } from "@/lib/platform/client-store"
import {
  applicationStatuses,
  applicationStatusLabels,
  defaultRadarPreferences,
  type ApplicationRecord,
  type ApplicationStatus,
  type RadarPreferences,
} from "@/lib/platform/types"
import { cn } from "@/lib/utils"
import { ApplyCopilotPanel, ApplyCopilotSheet } from "./apply-copilot"
import { CargoMultiCombobox, RegionSearchSelect, RichSelectMenu, type RichSelectOption } from "./rich-pickers"
import { WorkspaceHeader } from "./workspace-header"

const KANBAN_COLUMNS: { status: ApplicationStatus; title: string }[] = [
  { status: "guardada", title: "Guardadas" },
  { status: "postule", title: "Postulé" },
  { status: "entrevista", title: "Entrevistas" },
  { status: "oferta", title: "Ofertas" },
]

export function JobsWorkspace({
  cargos,
  regions,
}: {
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
}) {
  const { profile } = useProfile()
  const platform = usePlatformStore()
  const localKanban = useLocalKanban()
  const searchParams = useSearchParams()
  const { catalog, error: catalogError } = useCatalog()

  const initialTab =
    searchParams?.get("vista") === "tablero"
      ? "tablero"
      : searchParams?.get("vista") === "preferencias"
        ? "preferencias"
        : "radar"
  const initialStage = (searchParams?.get("etapa") as ApplicationStatus | null) ?? "todas"

  const [tab, setTab] = useState<string>(initialTab)
  const [stageFilter, setStageFilter] = useState<ApplicationStatus | "todas">(
    initialStage !== "todas" && applicationStatuses.includes(initialStage) ? initialStage : "todas",
  )
  const [query, setQuery] = useState("")
  const [quickFilter, setQuickFilter] = useState<"todas" | "directo" | "sueldo">("todas")
  const [activeOfferId, setActiveOfferId] = useState<string | null>(searchParams?.get("oferta") ?? null)
  const [mobileSheetMatch, setMobileSheetMatch] = useState<RadarMatch | null>(null)
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null)
  const [notesInput, setNotesInput] = useState("")
  const [followUpInput, setFollowUpInput] = useState("")
  const [contactInput, setContactInput] = useState("")
  const [salaryInput, setSalaryInput] = useState("")
  const [activeDragId, setActiveDragId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )

  const effectiveRadar = effectiveRadarPreferences(
    profile,
    platform.resumeSummary.extractedSkills,
    platform.resumeSummary.extractedYears,
    cargos,
  )

  const mergedAppsMap = useMemo(() => {
    const map = new Map<string, LocalKanbanItem>()
    for (const [id, rec] of Object.entries(platform.applications)) {
      const local = localKanban[id]
      map.set(id, {
        offerId: rec.offerId,
        status: rec.status,
        snapshot: rec.snapshot,
        notes: rec.notes || local?.notes || "",
        followUpAt: rec.followUpAt ?? local?.followUpAt ?? null,
        contact: local?.contact ?? "",
        offeredSalary: local?.offeredSalary ?? null,
        appliedAt: rec.appliedAt ?? local?.appliedAt ?? null,
        updatedAt: rec.updatedAt,
      })
    }
    for (const [id, local] of Object.entries(localKanban)) {
      if (!map.has(id)) map.set(id, local)
    }
    return map
  }, [platform.applications, localKanban])

  const allApps = useMemo(
    () => [...mergedAppsMap.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [mergedAppsMap],
  )
  const activeAppsCount = allApps.filter((a) => a.status !== "descartada").length

  const radarData = catalog
    ? computeRadar({
        radar: effectiveRadar,
        offers: catalog.offers,
        applications: platform.applications,
        cargos,
        regions,
      })
    : null

  const searchedMatches = radarData
    ? (filterJobs(radarData.allMatches, query) as RadarMatch[]).filter((m) => {
        if (mergedAppsMap.get(m.offer.id)?.status === "descartada") return false
        if (quickFilter === "directo") return m.fitsRole || m.high || m.presentSkills.length > 0
        if (quickFilter === "sueldo") return Boolean(m.offer.salary)
        return true
      })
    : []

  const selectedDesktopMatch =
    searchedMatches.find((m) => m.offer.id === activeOfferId) ?? searchedMatches[0] ?? null

  async function handleMoveOrUpdateApp(params: {
    offerId: string
    status: ApplicationStatus
    snapshot: LocalKanbanItem["snapshot"]
    notes?: string
    followUpAt?: string | null
    contact?: string
    offeredSalary?: number | null
  }) {
    upsertLocalKanbanItem(params)
    if (platform.ownerId) {
      await saveApplication({
        offerId: params.offerId,
        status: params.status,
        snapshot: params.snapshot,
        notes: params.notes,
      }).catch(() => undefined)
    }
  }

  async function handleRemoveApp(offerId: string) {
    removeLocalKanbanItem(offerId)
    if (platform.ownerId) {
      await removeApplication(offerId).catch(() => undefined)
    }
  }

  function handleExportCsv() {
    if (allApps.length === 0) return
    const csv = exportKanbanCsv(allApps)
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `miapoyo-postulaciones-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveDragId(String(event.active.id))
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragId(null)
    const { active, over } = event
    if (!over) return
    const targetStatus = String(over.id) as ApplicationStatus
    if (!applicationStatuses.includes(targetStatus)) return
    const item = mergedAppsMap.get(String(active.id))
    if (!item || item.status === targetStatus) return
    moveLocalKanbanItem(item.offerId, targetStatus)
    if (platform.ownerId) {
      void saveApplication({
        offerId: item.offerId,
        status: targetStatus,
        snapshot: item.snapshot,
      }).catch(() => undefined)
    }
  }

  async function handleDismissOffer(match: RadarMatch, hideCompany: boolean) {
    await handleMoveOrUpdateApp({
      offerId: match.offer.id,
      status: "descartada",
      snapshot: snapshotFromOffer(match.offer),
    })
    if (hideCompany && match.offer.company && platform.ownerId) {
      const nextExcluded = [...new Set([...effectiveRadar.excludedCompanies, match.offer.company])].slice(0, 40)
      await updateAccountProfile({
        radar: { ...effectiveRadar, excludedCompanies: nextExcluded },
      }).catch(() => undefined)
    }
  }

  const effectiveProfile = profile ?? {
    id: "local-guest",
    createdAt: "",
    cargo: "",
    region: "",
    modality: "Indiferente",
    experience: "Sin experiencia",
    radar: effectiveRadar,
  }

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-1 flex-col gap-0">
      <WorkspaceHeader
        section="Empleos"
        title="Radar y postulaciones"
        subtitle={effectiveRadar.roles.join(", ") || "Configura tus cargos objetivo"}
        actions={
          <TabsList className="no-scrollbar h-9 max-w-full justify-start overflow-x-auto rounded-lg bg-muted/70 p-0.5">
            <TabsTrigger value="radar" className="h-8 rounded-md px-3 text-xs">
              Radar
              {radarData ? (
                <span className="ml-1 text-muted-foreground tabular-nums">({searchedMatches.length})</span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="tablero" className="h-8 rounded-md px-3 text-xs">
              Postulaciones
              <span className="ml-1 text-muted-foreground tabular-nums">({activeAppsCount})</span>
            </TabsTrigger>
            <TabsTrigger value="preferencias" className="h-8 rounded-md px-3 text-xs">
              Preferencias
            </TabsTrigger>
          </TabsList>
        }
      />

      {/* VISTA 1: ESTACIÓN MAESTRO-DETALLE DEL RADAR */}
      <TabsContent value="radar" className="mt-0 flex flex-1 flex-col">
        {/* Barra de búsqueda y filtros */}
        <div className="flex flex-col gap-2.5 border-b border-black/[0.07] bg-[#FAFAFA] px-4 py-2.5 sm:flex-row sm:items-center sm:px-6">
          <div className="relative flex-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Label htmlFor="radar-search" className="sr-only">
              Filtrar por cargo, empresa o herramienta
            </Label>
            <Input
              id="radar-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por título, empresa o habilidad (ej. SQL, Python)…"
              className="h-9 rounded-lg bg-background pl-8.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtros rápidos">
            {(
              [
                ["todas", "Todas"],
                ["directo", "Con coincidencias"],
                ["sueldo", "Con sueldo"],
              ] as const
            ).map(([id, label]) => {
              const active = quickFilter === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQuickFilter(id)}
                  className={cn(
                    "inline-flex min-h-8 items-center rounded-md border px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {!catalog && !catalogError ? (
          <div className="p-6">
            <LoadingRows rows={5} label="Analizando ofertas vigentes" />
          </div>
        ) : catalogError ? (
          <div className="p-6">
            <ErrorState
              title="No pudimos conectar con el catálogo"
              description="Revisa tus postulaciones guardadas e intenta de nuevo en unos minutos."
            />
          </div>
        ) : searchedMatches.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="Sin resultados para este filtro"
              description="Limpia la búsqueda o ajusta tus cargos y habilidades en Preferencias."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("")
                    setQuickFilter("todas")
                  }}
                  className="min-h-9 rounded-lg"
                >
                  Restablecer filtros
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:divide-x lg:divide-black/[0.07]">
            {/* Lista maestra compacta a la izquierda */}
            <ul
              aria-label="Lista de ofertas compatibles"
              className="divide-y divide-black/[0.06] lg:max-h-[calc(100dvh-8.25rem)] lg:overflow-y-auto"
            >
              {searchedMatches.slice(0, 50).map((match) => {
                const { offer, score, freshnessLabel, isFresh, presentSkills, ineSalary } = match
                const tracked = platform.applications[offer.id]
                const isSelected = selectedDesktopMatch?.offer.id === offer.id
                return (
                  <li
                    key={offer.id}
                    className={cn(
                      "transition-colors",
                      isSelected ? "lg:bg-[#F5F5F4]" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <div className="p-4 sm:px-5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveOfferId(offer.id)
                            if (window.innerWidth < 1024) setMobileSheetMatch(match)
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{offer.company || "Empresa"}</span>
                            <span>·</span>
                            <span className={isFresh ? "font-medium text-foreground" : ""}>{freshnessLabel}</span>
                            <span>·</span>
                            <span>{offer.modality ? modalityLabels[offer.modality] : "Remoto"}</span>
                          </div>
                          <h2 className="mt-1 text-sm font-semibold leading-snug text-foreground">
                            {offer.title}
                          </h2>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {tracked && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-foreground">
                              {applicationStatusLabels[tracked.status]}
                            </span>
                          )}
                          <span
                            className={cn(
                              "rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums",
                              score >= 70
                                ? "bg-foreground text-background"
                                : "border border-black/[0.08] bg-background text-foreground",
                            )}
                          >
                            {score}%
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                          {offer.salary ? (
                            <span className="font-medium text-foreground">{salaryLabel(offer.salary)}</span>
                          ) : ineSalary ? (
                            <span>Ref. INE: {formatCLP(ineSalary.p50)}</span>
                          ) : null}
                          {presentSkills.slice(0, 3).map((skill) => (
                            <span
                              key={skill}
                              className="inline-flex items-center gap-0.5 rounded bg-muted/80 px-1.5 py-0.5 font-medium text-foreground"
                            >
                              <CheckIcon className="size-2.5" aria-hidden="true" />
                              {skill}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMobileSheetMatch(match)}
                            className="min-h-8 rounded-md px-2.5 text-xs lg:hidden"
                          >
                            Preparar
                          </Button>
                          <button
                            type="button"
                            onClick={() => handleDismissOffer(match, false)}
                            className="inline-flex min-h-7 items-center rounded px-1.5 text-[0.6875rem] text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            Descartar
                          </button>
                          {offer.company && (
                            <button
                              type="button"
                              onClick={() => handleDismissOffer(match, true)}
                              title={`Ocultar futuros avisos de ${offer.company}`}
                              aria-label={`Ocultar futuros avisos de ${offer.company}`}
                              className="inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <EyeOffIcon className="size-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>

            {/* Panel derecho fijo (Detalle + Co-Piloto de Postulación) en escritorio */}
            <aside
              aria-label="Co-Piloto de postulación"
              className="hidden min-h-0 lg:sticky lg:top-0 lg:block lg:h-[calc(100dvh-8.25rem)]"
            >
              {selectedDesktopMatch && (
                <ApplyCopilotPanel match={selectedDesktopMatch} profile={effectiveProfile} />
              )}
            </aside>
          </div>
        )}
      </TabsContent>

      {/* VISTA 2: TABLERO KANBAN / CRM DE POSTULACIONES (LOCAL-FIRST SIN CUENTA + SYNC) */}
      <TabsContent value="tablero" className="mt-0 flex-1 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar etapa">
            {(["todas", "guardada", "postule", "entrevista", "oferta", "descartada"] as const).map((st) => {
              const count =
                st === "todas"
                  ? activeAppsCount
                  : allApps.filter((a) => a.status === st).length
              const active = stageFilter === st
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStageFilter(st)}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span>{st === "todas" ? "Tablero activo" : applicationStatusLabels[st]}</span>
                  <span className="tabular-nums opacity-75">({count})</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            {!platform.ownerId && (
              <span className="text-[0.6875rem] text-muted-foreground">
                Guardado en este navegador
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={allApps.length === 0}
              onClick={handleExportCsv}
              className="min-h-9 gap-1.5 rounded-md px-3 text-xs"
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Exportar CSV
            </Button>
          </div>
        </div>

        {activeAppsCount === 0 && stageFilter === "todas" ? (
          <div className="rounded-xl border border-black/[0.08] p-8">
            <EmptyState
              title="Tu tablero aún está vacío"
              description="Guarda ofertas o marca postulaciones desde el Radar o el buscador para organizarlas por etapa, conservar sus requisitos y preparar entrevistas sin necesidad de cuenta."
              action={
                <Button type="button" size="sm" onClick={() => setTab("radar")} className="min-h-9 rounded-lg">
                  Explorar el Radar
                </Button>
              }
            />
          </div>
        ) : stageFilter === "todas" ? (
          <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {KANBAN_COLUMNS.map((col) => {
                const items = allApps.filter((a) => a.status === col.status)
                return (
                  <KanbanDroppableColumn key={col.status} status={col.status} title={col.title} count={items.length}>
                    {items.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-black/[0.08] p-4 text-center text-xs text-muted-foreground">
                        Sin ofertas en {col.title.toLowerCase()}
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {items.map((record) => (
                          <DraggableKanbanCard
                            key={record.offerId}
                            record={record}
                            defaultCargoSlug={effectiveProfile.cargo}
                            editing={editingNotesId === record.offerId}
                            notesDraft={notesInput}
                            followUpDraft={followUpInput}
                            contactDraft={contactInput}
                            salaryDraft={salaryInput}
                            onStartEdit={() => {
                              setEditingNotesId(record.offerId)
                              setNotesInput(record.notes)
                              setFollowUpInput(record.followUpAt ? record.followUpAt.slice(0, 10) : "")
                              setContactInput(record.contact ?? "")
                              setSalaryInput(record.offeredSalary ? String(record.offeredSalary) : "")
                            }}
                            onChangeNotes={setNotesInput}
                            onChangeFollowUp={setFollowUpInput}
                            onChangeContact={setContactInput}
                            onChangeSalary={setSalaryInput}
                            onSaveEdit={async () => {
                              const parsedSalary = Number(salaryInput.replace(/\D/g, ""))
                              await handleMoveOrUpdateApp({
                                offerId: record.offerId,
                                status: record.status,
                                snapshot: record.snapshot,
                                notes: notesInput.trim(),
                                followUpAt: followUpInput ? followUpInput : null,
                                contact: contactInput.trim(),
                                offeredSalary: Number.isFinite(parsedSalary) && parsedSalary > 0 ? parsedSalary : null,
                              })
                              setEditingNotesId(null)
                            }}
                            onCancelEdit={() => setEditingNotesId(null)}
                            onMoveStatus={(nextStatus) =>
                              void handleMoveOrUpdateApp({
                                offerId: record.offerId,
                                status: nextStatus,
                                snapshot: record.snapshot,
                              })
                            }
                            onRemove={() => void handleRemoveApp(record.offerId)}
                          />
                        ))}
                      </ul>
                    )}
                  </KanbanDroppableColumn>
                )
              })}
            </div>
            <DragOverlay>
              {activeDragId && mergedAppsMap.get(activeDragId) ? (
                <div className="rounded-lg border border-foreground/30 bg-background p-3 shadow-md">
                  <p className="text-[0.6875rem] font-medium text-muted-foreground">
                    {mergedAppsMap.get(activeDragId)!.snapshot.company || "Empresa"}
                  </p>
                  <p className="text-xs font-semibold text-foreground">
                    {mergedAppsMap.get(activeDragId)!.snapshot.title}
                  </p>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {allApps
              .filter((a) => a.status === stageFilter)
              .map((record) => (
                <KanbanApplicationCard
                  key={record.offerId}
                  record={record}
                  defaultCargoSlug={effectiveProfile.cargo}
                  editing={editingNotesId === record.offerId}
                  notesDraft={notesInput}
                  followUpDraft={followUpInput}
                  contactDraft={contactInput}
                  salaryDraft={salaryInput}
                  onStartEdit={() => {
                    setEditingNotesId(record.offerId)
                    setNotesInput(record.notes)
                    setFollowUpInput(record.followUpAt ? record.followUpAt.slice(0, 10) : "")
                    setContactInput(record.contact ?? "")
                    setSalaryInput(record.offeredSalary ? String(record.offeredSalary) : "")
                  }}
                  onChangeNotes={setNotesInput}
                  onChangeFollowUp={setFollowUpInput}
                  onChangeContact={setContactInput}
                  onChangeSalary={setSalaryInput}
                  onSaveEdit={async () => {
                    const parsedSalary = Number(salaryInput.replace(/\D/g, ""))
                    await handleMoveOrUpdateApp({
                      offerId: record.offerId,
                      status: record.status,
                      snapshot: record.snapshot,
                      notes: notesInput.trim(),
                      followUpAt: followUpInput ? followUpInput : null,
                      contact: contactInput.trim(),
                      offeredSalary: Number.isFinite(parsedSalary) && parsedSalary > 0 ? parsedSalary : null,
                    })
                    setEditingNotesId(null)
                  }}
                  onCancelEdit={() => setEditingNotesId(null)}
                  onMoveStatus={(nextStatus) =>
                    void handleMoveOrUpdateApp({
                      offerId: record.offerId,
                      status: nextStatus,
                      snapshot: record.snapshot,
                    })
                  }
                  onRemove={() => void handleRemoveApp(record.offerId)}
                />
              ))}
          </ul>
        )}
      </TabsContent>

      {/* VISTA 3: CONFIGURACIÓN DEL RADAR */}
      <TabsContent value="preferencias" className="mt-0 p-4 sm:p-6 lg:p-7">
        <RadarSettingsForm
          radar={effectiveRadar}
          cargos={cargos}
          regions={regions}
          offers={catalog?.offers ?? null}
          applications={platform.applications}
          onOpenRadar={() => setTab("radar")}
        />
      </TabsContent>

      <ApplyCopilotSheet
        match={mobileSheetMatch}
        profile={effectiveProfile}
        open={mobileSheetMatch !== null}
        onOpenChange={(open) => {
          if (!open) setMobileSheetMatch(null)
        }}
      />
    </Tabs>
  )
}

function KanbanDroppableColumn({
  status,
  title,
  count,
  children,
}: {
  status: ApplicationStatus
  title: string
  count: number
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={cn(
        "flex min-h-64 flex-col rounded-xl border bg-[#F8F8F7] p-3 transition-colors",
        isOver ? "border-foreground/50 bg-muted/60" : "border-black/[0.07]",
      )}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold text-foreground">{title}</h2>
        <span className="rounded bg-black/[0.06] px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
          {count}
        </span>
      </div>
      {children}
    </section>
  )
}

interface KanbanCardProps {
  record: LocalKanbanItem
  defaultCargoSlug?: string
  editing: boolean
  notesDraft: string
  followUpDraft: string
  contactDraft: string
  salaryDraft: string
  onStartEdit: () => void
  onChangeNotes: (v: string) => void
  onChangeFollowUp: (v: string) => void
  onChangeContact: (v: string) => void
  onChangeSalary: (v: string) => void
  onSaveEdit: () => void
  onCancelEdit: () => void
  onMoveStatus: (nextStatus: ApplicationStatus) => void
  onRemove: () => void
  dragHandleProps?: Record<string, unknown>
}

function DraggableKanbanCard(props: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: props.record.offerId,
  })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined

  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && "opacity-45")}>
      <KanbanApplicationCard {...props} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  )
}

function KanbanApplicationCard({
  record,
  defaultCargoSlug,
  editing,
  notesDraft,
  followUpDraft,
  contactDraft,
  salaryDraft,
  onStartEdit,
  onChangeNotes,
  onChangeFollowUp,
  onChangeContact,
  onChangeSalary,
  onSaveEdit,
  onCancelEdit,
  onMoveStatus,
  onRemove,
  dragHandleProps,
}: KanbanCardProps) {
  const { snapshot } = record
  const selectId = useId()
  const interviewHref = `/app/asistente?modo=entrevista&cargo=${encodeURIComponent(
    snapshot.cargoSlug ?? defaultCargoSlug ?? "",
  )}&oferta=${encodeURIComponent(record.offerId)}`

  return (
    <li className="rounded-lg border border-black/[0.08] bg-background p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.02)]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-1.5">
          {dragHandleProps && (
            <button
              type="button"
              {...dragHandleProps}
              aria-label={`Arrastrar o mover con teclado ${snapshot.title}`}
              className="mt-0.5 inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
            >
              <GripVerticalIcon className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <p className="truncate text-[0.6875rem] font-medium text-muted-foreground">
              {snapshot.company || "Empresa"} · {snapshot.sourceName}
            </p>
            <h3 className="mt-0.5 text-xs font-semibold leading-snug text-foreground">{snapshot.title}</h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Eliminar ${snapshot.title} del tablero`}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
        >
          <Trash2Icon className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.6875rem] text-muted-foreground tabular-nums">
        {record.appliedAt && <span>Postulaste el {new Date(record.appliedAt).toLocaleDateString("es-CL")}</span>}
        {record.followUpAt && (
          <span className="inline-flex items-center gap-1 text-foreground">
            <CalendarIcon className="size-3" aria-hidden="true" />
            Seguimiento: {record.followUpAt.slice(0, 10)}
          </span>
        )}
        {record.contact && (
          <span className="inline-flex items-center gap-1">
            <UserIcon className="size-3" aria-hidden="true" />
            {record.contact}
          </span>
        )}
        {record.offeredSalary ? (
          <span className="font-medium text-foreground">
            Ofrecido: {formatCLP(record.offeredSalary)}
          </span>
        ) : null}
      </div>

      <div className="mt-2.5">
        <RichSelectMenu
          id={selectId}
          size="sm"
          ariaLabel={`Mover etapa de ${snapshot.title}`}
          value={record.status}
          options={applicationStatuses.map((st) => ({
            value: st,
            label: applicationStatusLabels[st],
          }))}
          onChange={onMoveStatus}
        />
      </div>

      {editing ? (
        <div className="mt-2.5 space-y-2 rounded-md border border-black/[0.08] bg-[#FAFAFA] p-2.5">
          <div>
            <Label htmlFor={`${selectId}-notes`} className="text-[0.6875rem] text-muted-foreground">
              Notas privadas
            </Label>
            <Textarea
              id={`${selectId}-notes`}
              rows={2}
              value={notesDraft}
              onChange={(e) => onChangeNotes(e.target.value)}
              className="mt-1 rounded-md bg-background text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${selectId}-followup`} className="text-[0.6875rem] text-muted-foreground">
                Recordatorio
              </Label>
              <Input
                id={`${selectId}-followup`}
                type="date"
                value={followUpDraft}
                onChange={(e) => onChangeFollowUp(e.target.value)}
                className="mt-1 h-8 rounded-md bg-background text-xs"
              />
            </div>
            <div>
              <Label htmlFor={`${selectId}-salary`} className="text-[0.6875rem] text-muted-foreground">
                Sueldo ofrecido (CLP)
              </Label>
              <Input
                id={`${selectId}-salary`}
                inputMode="numeric"
                placeholder="Ej: 1200000"
                value={salaryDraft}
                onChange={(e) => onChangeSalary(e.target.value)}
                className="mt-1 h-8 rounded-md bg-background text-xs tabular-nums"
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`${selectId}-contact`} className="text-[0.6875rem] text-muted-foreground">
              Contacto / reclutador
            </Label>
            <Input
              id={`${selectId}-contact`}
              value={contactDraft}
              placeholder="Nombre, correo o teléfono"
              onChange={(e) => onChangeContact(e.target.value)}
              className="mt-1 h-8 rounded-md bg-background text-xs"
            />
          </div>
          <div className="flex gap-1.5">
            <Button type="button" size="sm" onClick={onSaveEdit} className="min-h-8 rounded-md px-2.5 text-xs">
              Guardar
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onCancelEdit} className="min-h-8 rounded-md text-xs">
              Cancelar
            </Button>
          </div>
        </div>
      ) : record.notes ? (
        <p className="mt-2 rounded bg-muted/60 px-2 py-1.5 text-[0.6875rem] text-foreground">{record.notes}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-black/[0.06] pt-2.5">
        <div className="flex items-center gap-1.5">
          {(record.status === "postule" || record.status === "entrevista" || record.status === "oferta") && (
            <Link
              href={interviewHref}
              className="inline-flex min-h-8 items-center gap-1 rounded-md bg-foreground px-2 text-[0.6875rem] font-medium text-background hover:bg-foreground/85"
            >
              <MessagesSquareIcon className="size-3" aria-hidden="true" />
              Entrevista
            </Link>
          )}
          <button
            type="button"
            onClick={onStartEdit}
            className="inline-flex min-h-8 items-center rounded-md border border-black/[0.08] px-2 text-[0.6875rem] text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {record.notes || record.contact || record.followUpAt || record.offeredSalary ? "Editar detalles" : "Notas y detalles"}
          </button>
        </div>

        <a
          href={snapshot.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-8 items-center gap-0.5 text-[0.6875rem] text-muted-foreground hover:text-foreground hover:underline"
        >
          Aviso
          <ArrowUpRightIcon className="size-3" aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

const SCHEDULE_RICH_OPTIONS: RichSelectOption<RadarPreferences["schedule"]>[] = [
  {
    value: "",
    label: "Cualquier jornada",
    description: "Muestra jornadas completas, parciales, por turnos o prácticas.",
  },
  {
    value: "completa",
    label: "Jornada completa",
    description: "Dedicación horaria estándar a tiempo completo.",
  },
  {
    value: "parcial",
    label: "Jornada parcial",
    description: "Medio tiempo o bloques horarios reducidos.",
  },
  {
    value: "turnos",
    label: "Por turnos",
    description: "Esquemas rotativos, 4x4, 7x7 o fines de semana.",
  },
  {
    value: "practica",
    label: "Práctica profesional",
    description: "Cupos para estudiantes o recién egresados.",
  },
]

const QUICK_STARTER_ROLES = [
  "Analista de datos",
  "Desarrollador de software",
  "Ejecutivo de ventas",
  "Contador auditor",
  "Administrativo",
]

function formatSalaryInputDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8)
  if (!digits) return ""
  return Number(digits).toLocaleString("es-CL")
}

function RadarSettingsForm({
  radar,
  cargos,
  regions,
  offers,
  applications,
  onOpenRadar,
}: {
  radar: RadarPreferences
  cargos: CargoRefOption[]
  regions: RegionRefOption[]
  offers: CatalogOffer[] | null
  applications: Record<string, ApplicationRecord>
  onOpenRadar: () => void
}) {
  const id = useId()
  const formId = `${id}-radar-form`
  const [roles, setRoles] = useState<string[]>(radar.roles)
  const [region, setRegion] = useState(radar.region)
  const [locationMode, setLocationMode] = useState<RadarPreferences["locationMode"]>(radar.locationMode)
  const [schedule, setSchedule] = useState<RadarPreferences["schedule"]>(radar.schedule)
  const [minSalary, setMinSalary] = useState(
    radar.minSalary ? formatSalaryInputDigits(String(radar.minSalary)) : "",
  )
  const [skills, setSkills] = useState<string[]>(radar.skills)
  const [skillDraft, setSkillDraft] = useState("")
  const [excludedKeywords, setExcludedKeywords] = useState<string[]>(radar.excludedKeywords)
  const [keywordDraft, setKeywordDraft] = useState("")
  const [alerts, setAlerts] = useState(radar.alerts)
  const [excludedCompanies, setExcludedCompanies] = useState<string[]>(radar.excludedCompanies)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const parsedSalary = useMemo(() => {
    const clean = minSalary.replace(/\D/g, "")
    if (!clean) return null
    const n = Number(clean)
    return n >= 100_000 ? n : null
  }, [minSalary])

  const draftRadar: RadarPreferences = useMemo(
    () => ({
      ...defaultRadarPreferences(),
      ...radar,
      roles,
      region,
      locationMode,
      schedule,
      minSalary: parsedSalary,
      skills,
      alerts,
      excludedCompanies,
      excludedKeywords,
    }),
    [alerts, excludedCompanies, excludedKeywords, locationMode, parsedSalary, radar, region, roles, schedule, skills],
  )

  const primaryCargo = useMemo(
    () =>
      roles[0]
        ? (cargos.find(
            (c) =>
              normalizeText(c.name) === normalizeText(roles[0]) ||
              c.slug === roles[0],
          ) ?? null)
        : null,
    [cargos, roles],
  )

  const primaryIneStats = useMemo(() => {
    if (!primaryCargo) return null
    const regional = region ? primaryCargo.byRegion[region] : null
    const p50 = regional?.p50 ?? primaryCargo.nationalP50
    const p25 = regional?.p50 ? regional.p25 : primaryCargo.nationalP25
    const scope =
      regional?.p50 && region
        ? (regions.find((r) => r.slug === region)?.name ?? "Región")
        : "Chile"
    return p50 ? { p50, p25, scope } : null
  }, [primaryCargo, region, regions])

  // Simulación instantánea (0 tokens) del impacto de las preferencias actuales sobre el catálogo vivo
  const livePreview = useMemo(() => {
    if (!offers) return null
    return computeRadar({
      radar: draftRadar,
      offers,
      applications,
      cargos,
      regions,
    })
  }, [applications, cargos, draftRadar, offers, regions])

  const relatedRoleSuggestions = useMemo(() => {
    if (!primaryCargo || roles.length >= 6) return []
    const existing = new Set(roles.map(normalizeText))
    const sameGroup = cargos
      .filter(
        (c) =>
          c.groupName === primaryCargo.groupName &&
          c.slug !== primaryCargo.slug &&
          !existing.has(normalizeText(c.name)),
      )
      .slice(0, 4)
      .map((c) => c.name)
    return sameGroup
  }, [cargos, primaryCargo, roles])

  function addRoleByName(name: string) {
    const clean = name.trim()
    if (!clean || roles.length >= 6) return
    if (!roles.some((r) => normalizeText(r) === normalizeText(clean))) {
      setRoles([...roles, clean])
      setFeedback(null)
    }
  }

  function promoteRoleToPrimary(index: number) {
    if (index <= 0 || index >= roles.length) return
    const chosen = roles[index]
    setRoles([chosen, ...roles.filter((_, idx) => idx !== index)])
    setFeedback(null)
  }

  function addSkill(raw = skillDraft) {
    const clean = raw.trim()
    if (!clean || skills.length >= 30) return
    if (!skills.some((s) => normalizeText(s) === normalizeText(clean))) {
      setSkills([...skills, clean])
      setFeedback(null)
    }
    if (raw === skillDraft) setSkillDraft("")
  }

  function addExcludedKeyword() {
    const clean = keywordDraft.trim()
    if (!clean || excludedKeywords.length >= 40) return
    if (!excludedKeywords.some((k) => normalizeText(k) === normalizeText(clean))) {
      setExcludedKeywords([...excludedKeywords, clean])
      setFeedback(null)
    }
    setKeywordDraft("")
  }

  async function persistPreferences(openRadarAfter = false) {
    if (saving) return
    setSaving(true)
    setFeedback(null)

    try {
      await updateAccountProfile({
        ...(primaryCargo ? { cargo: primaryCargo.slug } : {}),
        ...(region ? { region } : {}),
        radar: draftRadar,
        onboardingCompleted: true,
      })
      setFeedback({ kind: "ok", text: "Preferencias guardadas y aplicadas a tu Radar." })
      if (openRadarAfter) onOpenRadar()
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "No pudimos guardar los cambios.",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,0.85fr)] lg:items-start">
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault()
          void persistPreferences(false)
        }}
        className="space-y-6"
      >
        {/* BLOQUE 1: CARGOS OBJETIVO CON BUSCADOR DESPLEGABLE RICO Y PRIORIDAD */}
        <section
          aria-labelledby={`${id}-sec-cargos`}
          className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-black/[0.07] px-5 py-4 sm:px-6">
            <div>
              <h2 id={`${id}-sec-cargos`} className="text-sm font-semibold text-foreground">
                Cargos objetivo
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Suma hasta 6 puestos equivalentes. El primero define tu referencia salarial oficial del INE.
              </p>
            </div>
            <span className="rounded-md bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
              {roles.length} de 6 activos
            </span>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div>
              <Label htmlFor={`${id}-cargo-combo`} className="sr-only">
                Buscar y sumar cargo objetivo
              </Label>
              <CargoMultiCombobox
                id={`${id}-cargo-combo`}
                selectedRoles={roles}
                onAddRole={addRoleByName}
                cargos={cargos}
              />
            </div>

            {roles.length > 0 ? (
              <ul aria-label="Cargos objetivo seleccionados" className="grid gap-2.5 sm:grid-cols-2">
                {roles.map((roleName, idx) => {
                  const isPrimary = idx === 0
                  const matched = cargos.find((c) => normalizeText(c.name) === normalizeText(roleName))
                  const roleP50 = matched
                    ? ((region ? matched.byRegion[region]?.p50 : null) ?? matched.nationalP50)
                    : null
                  return (
                    <li
                      key={roleName}
                      className={cn(
                        "flex items-start justify-between gap-2.5 rounded-xl border p-3.5 transition-colors",
                        isPrimary
                          ? "border-foreground/35 bg-[#FAFAFA] shadow-[0_1px_2px_rgb(0_0_0/0.03)]"
                          : "border-black/[0.08] bg-background hover:border-black/20",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isPrimary ? (
                            <span className="inline-flex items-center gap-1 rounded bg-foreground px-1.5 py-0.5 text-[0.625rem] font-semibold text-background">
                              <TargetIcon className="size-2.5" aria-hidden="true" />
                              Principal
                            </span>
                          ) : (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground tabular-nums">
                              #{idx + 1}
                            </span>
                          )}
                          {roleP50 ? (
                            <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                              INE: {formatCLP(roleP50)}
                            </span>
                          ) : (
                            <span className="text-[0.6875rem] text-muted-foreground">Cargo personalizado</span>
                          )}
                        </div>
                        <p className="mt-1.5 truncate text-xs font-semibold text-foreground sm:text-[0.8125rem]">
                          {roleName}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => promoteRoleToPrimary(idx)}
                            title="Dejar como cargo principal"
                            aria-label={`Dejar ${roleName} como cargo principal`}
                            className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <ArrowUpIcon className="size-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setRoles(roles.filter((x) => x !== roleName))}
                          aria-label={`Quitar ${roleName}`}
                          className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        >
                          <XIcon className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-black/15 bg-[#FAFAFA] p-4">
                <p className="text-xs font-medium text-foreground">
                  Elige al menos un cargo para activar el cálculo de compatibilidad
                </p>
                <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                  Puedes buscar arriba o partir con uno de estos cargos frecuentes:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUICK_STARTER_ROLES.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => addRoleByName(starter)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.08] bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                    >
                      <PlusIcon className="size-3" aria-hidden="true" />
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {relatedRoleSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[0.6875rem] text-muted-foreground">Cargos cercanos sugeridos:</span>
                {relatedRoleSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => addRoleByName(sug)}
                    className="inline-flex min-h-7 items-center gap-1 rounded-md border border-dashed border-black/15 bg-[#FAFAFA] px-2 text-[0.6875rem] font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                  >
                    <PlusIcon className="size-2.5" aria-hidden="true" />
                    {sug}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* BLOQUE 2: MODALIDAD (TARJETAS VISUALES) + REGIÓN Y JORNADA (MENÚS A MEDIDA) */}
        <section
          aria-labelledby={`${id}-sec-ubicacion`}
          className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
        >
          <div className="border-b border-black/[0.07] px-5 py-4 sm:px-6">
            <h2 id={`${id}-sec-ubicacion`} className="text-sm font-semibold text-foreground">
              Dónde y en qué modalidad trabajar
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Define si buscas trabajo remoto, híbrido o presencial en una región específica de Chile.
            </p>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Modalidad de trabajo</Label>
              <div role="radiogroup" aria-label="Modalidad de trabajo" className="grid gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      value: "ambas",
                      title: "Abierta",
                      desc: "Remota, híbrida o presencial",
                      Icon: GlobeIcon,
                    },
                    {
                      value: "remoto",
                      title: "Solo remota",
                      desc: "100% a distancia desde casa",
                      Icon: LaptopIcon,
                    },
                    {
                      value: "local",
                      title: "En mi región",
                      desc: "Presencial o híbrida local",
                      Icon: Building2Icon,
                    },
                  ] as const
                ).map(({ value, title, desc, Icon }) => {
                  const selected = locationMode === value
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setLocationMode(value)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                        selected
                          ? "border-foreground bg-[#FAFAFA] ring-1 ring-foreground"
                          : "border-black/[0.09] bg-background hover:border-foreground/30 hover:bg-[#FAFAFA]/60",
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={cn("size-4", selected ? "text-foreground" : "text-muted-foreground")}
                          aria-hidden="true"
                        />
                        {selected && (
                          <span className="inline-flex size-4 items-center justify-center rounded-full bg-foreground text-background">
                            <CheckIcon className="size-2.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-foreground">{title}</p>
                      <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">{desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-region-picker`} className="text-xs font-medium">
                  Región de referencia
                </Label>
                <RegionSearchSelect
                  id={`${id}-region-picker`}
                  value={region}
                  onChange={setRegion}
                  regions={regions}
                  primaryCargo={primaryCargo}
                />
                {locationMode === "remoto" && (
                  <p className="text-[0.6875rem] text-muted-foreground">
                    En modo solo remoto tu región se usa únicamente para consultar el sueldo INE local.
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-schedule-picker`} className="text-xs font-medium">
                  Tipo de jornada
                </Label>
                <RichSelectMenu
                  id={`${id}-schedule-picker`}
                  ariaLabel="Tipo de jornada"
                  value={schedule}
                  onChange={setSchedule}
                  options={SCHEDULE_RICH_OPTIONS}
                  leadingIcon={<ClockIcon className="size-4" />}
                />
              </div>
            </div>
          </div>
        </section>

        {/* BLOQUE 3: SUELDO MÍNIMO CON ATAJOS INE + HABILIDADES */}
        <section
          aria-labelledby={`${id}-sec-sueldo-skills`}
          className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
        >
          <div className="border-b border-black/[0.07] px-5 py-4 sm:px-6">
            <h2 id={`${id}-sec-sueldo-skills`} className="text-sm font-semibold text-foreground">
              Piso salarial y herramientas
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Filtra rentas bajo tu objetivo cuando el aviso informe sueldo y declara las tecnologías que dominas.
            </p>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="space-y-2">
              <Label htmlFor={`${id}-min-salary`} className="text-xs font-medium">
                Sueldo líquido mínimo mensual (CLP)
              </Label>
              <div className="relative max-w-sm">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-semibold text-muted-foreground"
                >
                  $
                </span>
                <Input
                  id={`${id}-min-salary`}
                  inputMode="numeric"
                  value={minSalary}
                  onChange={(e) => setMinSalary(formatSalaryInputDigits(e.target.value))}
                  placeholder="Sin mínimo excluyente"
                  className="h-10.5 rounded-xl pl-7 pr-14 text-sm tabular-nums"
                />
                {minSalary && (
                  <button
                    type="button"
                    onClick={() => setMinSalary("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              {primaryIneStats && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[0.6875rem] text-muted-foreground">
                    Atajos INE ({primaryIneStats.scope}):
                  </span>
                  {primaryIneStats.p25 && (
                    <button
                      type="button"
                      onClick={() => setMinSalary(formatSalaryInputDigits(String(Math.round(primaryIneStats.p25!))))}
                      className="inline-flex min-h-7 items-center rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2 text-[0.6875rem] font-medium text-foreground transition-colors hover:border-foreground tabular-nums"
                    >
                      P25 ({formatCLP(primaryIneStats.p25)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMinSalary(formatSalaryInputDigits(String(Math.round(primaryIneStats.p50))))}
                    className="inline-flex min-h-7 items-center rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2 text-[0.6875rem] font-medium text-foreground transition-colors hover:border-foreground tabular-nums"
                  >
                    Mediana ({formatCLP(primaryIneStats.p50)})
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-black/[0.06] pt-5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`${id}-skills`} className="text-xs font-medium">
                  Herramientas y competencias en tu perfil
                </Label>
                <span className="text-[0.6875rem] text-muted-foreground tabular-nums">{skills.length}/30</span>
              </div>
              <div className="flex gap-2">
                <Input
                  id={`${id}-skills`}
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addSkill()
                    }
                  }}
                  placeholder="Ej. SQL, Excel, Python, Power BI, Inglés…"
                  className="h-10.5 rounded-xl text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addSkill()}
                  className="min-h-10.5 shrink-0 rounded-xl px-4 text-xs"
                >
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  Sumar
                </Button>
              </div>

              {skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {skills.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSkills(skills.filter((x) => x !== s))}
                      className="inline-flex min-h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.09] bg-[#FAFAFA] px-2.5 text-xs font-medium text-foreground transition-colors hover:border-destructive/40 hover:bg-muted"
                    >
                      {s}
                      <XIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}

              {livePreview && livePreview.topMissingSkills.length > 0 && (
                <div className="rounded-xl border border-dashed border-black/15 bg-[#FAFAFA] p-3">
                  <p className="text-[0.6875rem] text-muted-foreground">
                    Pedidas con frecuencia en tus avisos compatibles (clic para sumar si ya la manejas):
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {livePreview.topMissingSkills.map(({ label, count }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => addSkill(label)}
                        className="inline-flex min-h-7 items-center gap-1 rounded-md border border-black/[0.09] bg-background px-2 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                      >
                        <PlusIcon className="size-3" aria-hidden="true" />
                        <span>{label}</span>
                        <span className="text-[0.6875rem] text-muted-foreground tabular-nums">({count})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* BLOQUE 4: EXCLUSIONES Y PREFERENCIA DE DESTACADOS */}
        <section
          aria-labelledby={`${id}-sec-exclusiones`}
          className="overflow-hidden rounded-xl border border-black/[0.08] bg-background"
        >
          <div className="border-b border-black/[0.07] px-5 py-4 sm:px-6">
            <h2 id={`${id}-sec-exclusiones`} className="text-sm font-semibold text-foreground">
              Exclusiones y avisos
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Oculta palabras en los títulos o administra las empresas que descartaste del Radar.
            </p>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-exclude-kw`} className="text-xs font-medium">
                Ocultar avisos cuyo título contenga
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`${id}-exclude-kw`}
                  value={keywordDraft}
                  onChange={(e) => setKeywordDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addExcludedKeyword()
                    }
                  }}
                  placeholder="Ej. Práctica, Senior, Ventas en terreno…"
                  className="h-10 rounded-xl text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addExcludedKeyword}
                  className="min-h-10 shrink-0 rounded-xl px-3.5 text-xs"
                >
                  Ocultar palabra
                </Button>
              </div>
              {excludedKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {excludedKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setExcludedKeywords(excludedKeywords.filter((x) => x !== kw))}
                      className="inline-flex min-h-7 items-center gap-1 rounded-md border bg-muted/60 px-2.5 text-xs"
                    >
                      Sin «{kw}»
                      <XIcon className="size-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {excludedCompanies.length > 0 && (
              <div className="space-y-1.5 border-t border-black/[0.06] pt-4">
                <p className="text-xs font-medium text-foreground">
                  Empresas silenciadas (clic para volver a mostrarlas):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {excludedCompanies.map((comp) => (
                    <button
                      key={comp}
                      type="button"
                      onClick={() => setExcludedCompanies(excludedCompanies.filter((c) => c !== comp))}
                      className="inline-flex min-h-7 items-center gap-1 rounded-md border bg-muted px-2.5 text-xs"
                    >
                      {comp}
                      <XIcon className="size-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3.5">
              <div>
                <Label htmlFor={`${id}-alerts-switch`} className="text-xs font-medium text-foreground">
                  Destacar avisos nuevos de alto calce
                </Label>
                <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                  Prioriza publicaciones recientes en tu resumen diario.
                </p>
              </div>
              <Switch id={`${id}-alerts-switch`} checked={alerts} onCheckedChange={setAlerts} />
            </div>
          </div>
        </section>
      </form>

      {/* COLUMNA DERECHA FIJA: SIMULADOR DE IMPACTO EN VIVO + GUARDADO */}
      <aside
        aria-label="Impacto en vivo de tus preferencias"
        className="space-y-4 lg:sticky lg:top-5"
      >
        <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-background">
          <div className="border-b border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5">
            <p className="text-xs font-semibold text-foreground">Simulación en tiempo real</p>
            <p className="text-[0.6875rem] text-muted-foreground">
              Así responde el catálogo vigente con tus ajustes actuales.
            </p>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 divide-x overflow-hidden rounded-xl border border-black/[0.07] bg-[#FAFAFA]">
              <div className="p-3.5">
                <p className="text-[0.6875rem] text-muted-foreground">Ofertas compatibles</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {livePreview ? livePreview.unreviewed.length : 0}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[0.6875rem] text-muted-foreground">Calce directo</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {livePreview ? livePreview.highMatchCount : 0}
                </p>
              </div>
            </div>

            {primaryIneStats && (
              <div className="flex items-baseline justify-between rounded-lg border border-black/[0.07] px-3.5 py-2.5 text-xs">
                <span className="text-muted-foreground">Mediana INE ({primaryIneStats.scope})</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCLP(primaryIneStats.p50)}
                </span>
              </div>
            )}

            {livePreview && livePreview.dailySelection.length > 0 && (
              <div className="space-y-2">
                <p className="text-[0.6875rem] font-medium text-muted-foreground">
                  Primeras coincidencias con esta configuración:
                </p>
                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-xl border border-black/[0.07]">
                  {livePreview.dailySelection.slice(0, 3).map((m) => (
                    <li key={m.offer.id} className="flex items-center justify-between gap-2.5 bg-background px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">{m.offer.title}</p>
                        <p className="truncate text-[0.6875rem] text-muted-foreground">
                          {m.offer.company || "Empresa"} · {m.offer.modality ? modalityLabels[m.offer.modality] : "Remoto"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[0.6875rem] font-semibold text-foreground tabular-nums">
                        {m.score}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {feedback && (
              <p
                role={feedback.kind === "error" ? "alert" : "status"}
                className={
                  feedback.kind === "error"
                    ? "rounded-lg border border-destructive/40 px-3 py-2 text-xs text-destructive"
                    : "flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs text-foreground"
                }
              >
                {feedback.kind === "ok" && <CheckCircle2Icon className="size-3.5 shrink-0" aria-hidden="true" />}
                <span>{feedback.text}</span>
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <Button
                type="submit"
                form={formId}
                size="sm"
                disabled={saving}
                className="min-h-10 w-full justify-center rounded-xl text-xs"
              >
                {saving ? "Guardando…" : "Guardar preferencias"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => void persistPreferences(true)}
                className="min-h-9.5 w-full justify-center rounded-xl text-xs"
              >
                Guardar y ver en Radar
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
