"use client"

import { ArrowUpRightIcon, BellIcon, BriefcaseBusinessIcon, DownloadIcon, FilterIcon, SearchIcon, SlidersHorizontalIcon, Trash2Icon } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { getCourse } from "@/data/programbi/cursos"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { HIGH_MATCH, schedules, type CatalogOffer, type JobStatus, type SavedJob, type SearchProfile } from "@/lib/jobs/catalog-model"
import { useCatalog } from "@/lib/jobs/catalog-client"
import { peekOpenResume, subscribeToOpenResume } from "@/lib/jobs/cv-bridge"
import { accountKey, initialJobs, updateStoredJobs, useStoredJobs } from "@/lib/jobs/personal-store"
import { courseGap, filterJobs, rankJobs, scoreJob } from "@/lib/jobs/search-ranking"
import { forgetSearchReturn, readSearchReturn, rememberSearch, type SearchView } from "@/lib/jobs/search-return"
import { scheduleLabels } from "@/lib/jobs/types"
import { programbiUrl } from "@/lib/programbi"
import { saveDownload } from "@/lib/resume/download"
import { cn } from "@/lib/utils"
import { ArchivedOffers } from "./archived-offers"
import { PersonalizedOfferCard } from "./personal-offer-card"
import { JobProfileForm, type SearchOption } from "./search-profile"

const Auth = dynamic(() => import("@/components/auth/register-dialog"), { ssr: false })

const views = [
  ["todas", "Recomendadas"], ["guardada", "Guardadas"], ["postule", "Postulé"],
  ["entrevista", "Entrevistas"], ["descartada", "Descartadas"],
] as const
export function JobDashboard({ regions, roles, noticeId, returnOfferId, fromCv }: {
  regions: SearchOption[]; roles: SearchOption[]; noticeId?: string; returnOfferId?: string; fromCv: boolean
}) {
  const { profile, ready } = useProfile()
  const owner = accountKey(profile?.email)
  const [pending, setPending] = useState<SearchProfile | null>(null)
  const [auth, setAuth] = useState(false)
  const openCv = useSyncExternalStore(subscribeToOpenResume, peekOpenResume, () => null)
  if (!ready) return <p role="status" className="container-page py-7 text-sm text-muted-foreground">Cargando tu búsqueda…</p>
  return (
    <>
      <Workspace key={[owner, noticeId, returnOfferId, fromCv].join("/")} owner={owner} regions={regions} roles={roles} pending={pending} openCv={openCv}
        noticeId={owner ? noticeId : undefined} returnOfferId={returnOfferId} fromCv={fromCv}
        onRequireAccount={(draft) => { setPending(draft); setAuth(true) }} />
      {auth && <Auth context="jobs" onClose={() => setAuth(false)} />}
    </>
  )
}

function Workspace({ owner, pending, regions, roles, openCv, noticeId, returnOfferId, fromCv, onRequireAccount }: {
  owner: string; pending: SearchProfile | null; regions: SearchOption[]; roles: SearchOption[];
  openCv: ReturnType<typeof peekOpenResume>; noticeId?: string; returnOfferId?: string; fromCv: boolean; onRequireAccount: (profile: SearchProfile) => void
}) {
  const stored = useStoredJobs(owner)
  const [restored] = useState(() => readSearchReturn(returnOfferId, owner))
  const [active, setActive] = useState<SearchProfile | null>(restored?.profile ?? null)
  const [volatile, setVolatile] = useState<Record<string, SavedJob>>(restored?.volatile ?? {})
  const [view, setView] = useState<SearchView>(restored?.view ?? "todas")
  const [query, setQuery] = useState(restored?.query ?? "")
  const [schedule, setSchedule] = useState(restored?.schedule ?? "")
  const [highOnly, setHighOnly] = useState(restored?.highOnly ?? false)
  const [expanded, setExpanded] = useState(restored?.expanded ?? false)
  const [limit, setLimit] = useState(restored?.limit ?? 24)
  const [editing, setEditing] = useState(fromCv || Boolean(pending))
  const [clear, setClear] = useState(false)
  const [message, setMessage] = useState("")
  const [formKey, setFormKey] = useState(0)
  const { catalog, error } = useCatalog()
  const profile = active ?? stored?.profile ?? null
  const formVisible = !profile || editing
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const handledReturn = useRef(false)
  const states = stored?.applications ?? volatile
  const ranked = profile && catalog ? rankJobs(profile, catalog.offers) : []
  const recommended = ranked.filter(({ fitsRole, offer }) => fitsRole && states[offer.id]?.status !== "descartada")
  const alternatives = ranked.filter(({ fitsRole, offer }) => !fitsRole && states[offer.id]?.status !== "descartada")
  const tracked = profile && catalog && view !== "todas" ? catalog.offers.filter(({ id }) => states[id]?.status === view)
    .map((offer) => scoreJob(profile, offer)).sort((a, b) => b.score - a.score) : []
  const forView = noticeId ? ranked.filter(({ offer }) => offer.id === noticeId)
    : view === "todas" ? expanded && !highOnly ? [...recommended, ...alternatives] : recommended : tracked
  const filtered = filterJobs(forView, query).filter(({ offer, high }) =>
    (!schedule || offer.schedule === schedule) && (!highOnly || high))
  const catalogIds = new Set(catalog?.offers.map(({ id }) => id))
  const archived = noticeId || view === "todas" || query || schedule || highOnly ? [] :
    Object.entries(states).filter(([id, state]) => state.status === view && !catalogIds.has(id))
  const resultCount = filtered.length + archived.length
  const canExpand = !noticeId && view === "todas" && !highOnly &&
    (expanded || filterJobs(alternatives, query).some(({ offer }) => !schedule || schedule === offer.schedule))
  const activeFilters = Number(Boolean(query.trim())) + Number(Boolean(schedule)) + Number(highOnly)
  const suggest = !noticeId && view === "todas" ? courseGap(recommended) : null
  const onlyRemote = Boolean(catalog?.offers.length && catalog.offers.every((offer) => offer.modality === "remoto"))

  useEffect(() => {
    if (!returnOfferId || handledReturn.current || (!catalog && !error)) return
    handledReturn.current = true
    const target = document.getElementById("oferta-" + returnOfferId) ?? resultsHeading.current
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: "start" })
  }, [catalog, error, returnOfferId])

  function apply(next: SearchProfile) {
    setActive(next)
    setView("todas")
    setExpanded(false)
    setLimit(24)
    track("job_profile_complete", { saved: false, role_count: next.roles.length, has_skills: next.skills.length > 0 })
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setEditing(false)
      window.requestAnimationFrame(() => {
        resultsHeading.current?.focus({ preventScroll: true })
        resultsHeading.current?.scrollIntoView({ block: "start" })
      })
    }
  }

  function save(next: SearchProfile) {
    if (!owner) return false
    const ok = updateStoredJobs(owner, (previous) => previous ? { ...previous, profile: next } : {
      ...initialJobs(owner, next), applications: volatile,
    })
    if (ok) {
      setActive(next)
      setVolatile({})
      setView("todas")
      setExpanded(false)
      track("job_profile_complete", { saved: true, role_count: next.roles.length, has_skills: next.skills.length > 0 })
    }
    return ok
  }

  function mark(offer: CatalogOffer, status: JobStatus) {
    const entry: SavedJob = { status, title: offer.title, company: offer.company, source: offer.source.name, url: offer.url }
    let saved = false
    if (stored) saved = updateStoredJobs(owner, (previous) => previous ? {
      ...previous, applications: { ...previous.applications, [offer.id]: entry },
      notifications: previous.notifications.map((notice) => notice.id === offer.id ? { ...notice, read: true } : notice),
    } : null)
    else setVolatile((current) => ({ ...current, [offer.id]: entry }))
    if (stored && !saved) { setMessage("No pudimos guardar el estado en este navegador."); return }
    setMessage(saved ? "Estado actualizado." : "Estado actualizado para esta visita. Guarda el perfil para conservarlo.")
    if (status === "guardada") track("job_save", { source: offer.source.id })
  }

  function deleteProfile() {
    if (!stored || !updateStoredJobs(owner, () => null)) { setMessage("No pudimos borrar el perfil."); return }
    setActive(null)
    forgetSearchReturn()
    setVolatile({})
    setFormKey((key) => key + 1)
    setClear(false)
    setView("todas")
    setMessage("Borramos tu perfil, estados y avisos de este navegador.")
  }

  return (
    <div className="min-w-0 bg-muted/45 pb-10">
      <div className="container-page pt-8 sm:pt-11">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-2 border-b pb-4 sm:gap-x-4 sm:pb-5">
          <div className="min-w-0">
            <Link href="/empleos" className="inline-flex min-h-10 items-center text-xs font-medium text-muted-foreground underline underline-offset-4">Empleos en Chile</Link>
            <h1 className="display text-[clamp(2.35rem,10vw,3rem)] sm:text-6xl">Mis <em>ofertas</em></h1>
          </div>
          <Link href="/empleos/avisos" className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-background px-4 text-sm font-medium hover:bg-muted">
            <BellIcon className="size-4" aria-hidden="true" /> Avisos
          </Link>
          <p className="col-span-full max-w-xl text-sm leading-relaxed text-muted-foreground">Encuentra avisos de fuentes autorizadas y ordénalos según tu perfil. Tú decides dónde y cuándo postular.</p>
        </div>
        <div className="mt-5 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(17rem,0.72fr)_minmax(0,1.6fr)]">
          <div className="min-w-0">
            {profile && (
              <Button type="button" variant="outline" onClick={() => setEditing(!formVisible)} aria-expanded={formVisible} aria-controls="job-profile-panel"
                className="mb-3 flex min-h-12 w-full justify-between rounded-xl px-3 lg:hidden">
                <span className="min-w-0 truncate">{profile.roles.join(", ")}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"><SlidersHorizontalIcon aria-hidden="true" /> {formVisible ? "Cerrar" : "Editar búsqueda"}</span>
              </Button>
            )}
            <aside id="job-profile-panel" className={cn("min-w-0 space-y-5 rounded-2xl border bg-background px-4 py-4 sm:px-5 lg:py-5", !formVisible && "hidden lg:block")} aria-label="Configurar búsqueda">
              <JobProfileForm key={formKey} initial={formKey === 0 ? pending ?? restored?.profile ?? stored?.profile ?? null : null} regions={regions} roles={roles} owner={owner}
                openCv={openCv} showCvImport={Boolean(openCv)} startWithPreferences={Boolean(pending)}
                onApply={apply} onSave={save} onRequireAccount={onRequireAccount} />
              {stored && (
                <div className="space-y-2 border-t pt-3">
                  <Button type="button" variant="outline" className="min-h-10" onClick={() => saveDownload(
                    new Blob([JSON.stringify(stored, null, 2)], { type: "application/json" }), "miapoyo-busqueda-empleo.json",
                  )}><DownloadIcon aria-hidden="true" /> Exportar mis datos</Button>
                  <Button type="button" variant="ghost" className="min-h-10" onClick={() => setClear(true)}><Trash2Icon aria-hidden="true" /> Borrar mis datos</Button>
                  {clear && (
                    <div className="space-y-2 rounded-xl border p-3">
                      <p className="text-xs">Se borrarán el perfil, los estados y los avisos de empleo en este navegador.</p>
                      <Button type="button" className="min-h-10" onClick={deleteProfile}>Confirmar borrado</Button>
                      <Button type="button" variant="ghost" className="min-h-10" onClick={() => setClear(false)}>Cancelar</Button>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
          <section aria-labelledby="resultados-job" className="min-w-0 space-y-3">
            <div className="space-y-3 rounded-2xl border bg-background p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="resultados-job" ref={resultsHeading} tabIndex={-1} className="scroll-mt-24 text-lg font-semibold outline-none">Ofertas para ti</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {profile ? "Mostramos primero las coincidencias con tu cargo." : "Completa tu cargo objetivo para calcular el calce."}
                  </p>
                  {onlyRemote && <p className="mt-1 text-xs text-muted-foreground">Catálogo actual de empleos remotos disponibles desde Chile.</p>}
                </div>
              </div>
              {noticeId ? <Link href="/empleos/mis-ofertas#resultados-job" className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">Volver a todas mis ofertas</Link> : <>
                <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5 lg:mx-0 lg:flex-wrap lg:px-0 lg:pb-0" role="group" aria-label="Estados de seguimiento">
                  {views.map(([key, name]) => (
                    <Button key={key} type="button" aria-pressed={view === key} variant={view === key ? "default" : "ghost"} className="h-11 shrink-0 rounded-full px-3 text-xs lg:h-10"
                      onClick={() => { setView(key); setLimit(24) }}>{name}</Button>
                  ))}
                </div>
                <div className="hidden border-t pt-3 lg:block">
                  <ResultFilters query={query} schedule={schedule} highOnly={highOnly} onQuery={(value) => { setQuery(value); setLimit(24) }}
                    onSchedule={(value) => { setSchedule(value); setLimit(24) }} onHighOnly={(value) => { setHighOnly(value); setLimit(24) }} />
                </div>
                <div className="flex items-center justify-between gap-3 border-t pt-2 lg:hidden">
                  <p className="text-xs text-muted-foreground">{profile && catalog ? `${resultCount} ${resultCount === 1 ? "oferta" : "ofertas"}` : "Calce según tu perfil"}</p>
                  <Sheet>
                    <SheetTrigger asChild><Button type="button" variant="outline" className="h-11 rounded-xl">
                      <SlidersHorizontalIcon aria-hidden="true" /> Filtros {activeFilters > 0 && <span className="rounded-md bg-muted px-1.5 tabular-nums">{activeFilters}</span>}
                    </Button></SheetTrigger>
                    <SheetContent side="bottom" className="max-h-[85dvh] gap-0 overflow-y-auto overscroll-contain rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
                      <SheetHeader className="border-b pr-14">
                        <SheetTitle>Filtrar ofertas</SheetTitle>
                        <SheetDescription>Acota los resultados de tu búsqueda.</SheetDescription>
                      </SheetHeader>
                      <div className="space-y-4 p-4">
                        <ResultFilters query={query} schedule={schedule} highOnly={highOnly} onQuery={(value) => { setQuery(value); setLimit(24) }}
                          onSchedule={(value) => { setSchedule(value); setLimit(24) }} onHighOnly={(value) => { setHighOnly(value); setLimit(24) }} />
                        <div className="grid grid-cols-2 gap-2">
                          <Button type="button" variant="outline" className="h-11" disabled={!activeFilters}
                            onClick={() => { setQuery(""); setSchedule(""); setHighOnly(false); setLimit(24) }}>Limpiar</Button>
                          <SheetClose asChild><Button type="button" className="h-11">Ver resultados</Button></SheetClose>
                        </div>
                      </div>
                    </SheetContent>
                  </Sheet>
                </div>
              </>}
            </div>
            {message && <p role="status" className="rounded-xl border bg-background p-3 text-xs">{message}</p>}
            {error || catalog?.sources.some((source) => source.state === "error") ? (
              <p role="status" className="rounded-xl border bg-background p-3 text-sm">Una fuente está temporalmente sin conexión. Las demás ofertas siguen disponibles.</p>
            ) : null}

            {!catalog && !error ? (
              <p role="status" className="rounded-2xl border bg-background p-5 text-sm text-muted-foreground">Consultando fuentes autorizadas…</p>
            ) : !profile ? (
              <div className="rounded-2xl border border-dashed bg-background p-6">
                <BriefcaseBusinessIcon className="mb-3 size-5" aria-hidden="true" />
                <h3 className="font-semibold">Parte por lo que buscas</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Completa al menos un cargo y elige «Ver ofertas». Puedes explorar sin guardar tu perfil.</p>
              </div>
            ) : !resultCount ? (
              <div className="rounded-2xl border border-dashed bg-background p-6">
                <FilterIcon className="mb-3 size-5" aria-hidden="true" />
                <h3 className="font-semibold">{!noticeId && view === "todas" && !recommended.length ? "Sin coincidencias directas" : "Sin ofertas para esta vista"}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {noticeId ? "La oferta de este aviso ya no aparece en tus resultados. Puedes volver a todas tus ofertas."
                    : profile.locationMode === "local" && catalog?.sources.some(({ id }) => id === "jobicy")
                    ? "El catálogo actual incluye avisos remotos. Para verlos, elige «En mi zona o remoto» en el perfil."
                    : "Cambia los filtros o revisa otra categoría mientras llegan nuevos avisos."}
                </p>
                {canExpand && <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => { setExpanded(!expanded); setLimit(24) }}>
                  {expanded ? "Ver solo coincidencias directas" : "Ver otros cargos"}
                </Button>}
              </div>
            ) : (
              <>
                <p aria-live="polite" className={cn("px-1 text-xs text-muted-foreground", !noticeId && "sr-only lg:not-sr-only")}>{resultCount} {resultCount === 1 ? "resultado" : "resultados"}</p>
                {suggest && (
                  <div className="rounded-xl border bg-background px-4 py-3 text-xs text-muted-foreground">
                    <p>{suggest.skill === "power bi" ? "Power BI" : getCourse(suggest.id).skill} aparece en {suggest.count} ofertas de calce alto y falta en tu perfil. Si quieres aprenderlo,{" "}
                      <a href={programbiUrl("busqueda_empleo", getCourse(suggest.id).path, suggest.id)} target="_blank" rel="noopener noreferrer"
                        onClick={() => track("job_course_click", { course: suggest.id })} className="inline-flex min-h-10 items-center gap-1 font-medium text-foreground underline underline-offset-3">
                        ver curso de ProgramBI <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                      </a>
                    </p>
                  </div>
                )}
                {filtered.slice(0, limit).map((job) => (
                  <PersonalizedOfferCard key={job.offer.id + ":" + job.score + ":" + job.reasons.join("|")} job={job} state={states[job.offer.id]?.status} showScore={job.fitsRole}
                    alternative={!job.fitsRole && view === "todas" && !noticeId}
                    regionName={regions.find(({ slug }) => slug === job.offer.regionSlug)?.name} onState={(status) => mark(job.offer, status)} noticeId={noticeId}
                    onAdapt={() => { if (profile) rememberSearch({ offerId: job.offer.id, noticeId, owner, profile, view, query, schedule, highOnly, expanded, limit, volatile }) }} />
                ))}
                <ArchivedOffers entries={archived.slice(0, limit)} />
                {(filtered.length > limit || archived.length > limit) && (
                  <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit(limit + 24)}>Mostrar más ofertas</Button>
                )}
                {canExpand && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => { setExpanded(!expanded); setLimit(24) }}>
                  {expanded ? "Ver solo coincidencias directas" : "Ver otros cargos"}
                </Button>}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function ResultFilters({ query, schedule, highOnly, onQuery, onSchedule, onHighOnly }: {
  query: string; schedule: string; highOnly: boolean; onQuery: (value: string) => void
  onSchedule: (value: string) => void; onHighOnly: (value: boolean) => void
}) {
  const id = useId()
  return (
    <div className="space-y-2">
      <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="relative min-w-0">
          <SearchIcon className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground lg:top-3" aria-hidden="true" />
          <Input aria-label="Filtrar ofertas por palabra" placeholder="Cargo, empresa o habilidad" value={query}
            onChange={(event) => onQuery(event.target.value)} className="h-11 pl-9 text-base lg:h-10 lg:text-sm" />
        </div>
        <NativeSelect aria-label="Filtrar por jornada" value={schedule} className="h-11 w-full text-base lg:h-10 lg:text-sm" onChange={(event) => onSchedule(event.target.value)}>
          <NativeSelectOption value="">Toda jornada</NativeSelectOption>
          {schedules.map((key) => <NativeSelectOption key={key} value={key}>{scheduleLabels[key]}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id={id} checked={highOnly} onCheckedChange={(value) => onHighOnly(value === true)} />
        <Label htmlFor={id} className="min-h-11 py-1 text-sm lg:min-h-10 lg:text-xs">Solo calce alto ({HIGH_MATCH} o más)</Label>
      </div>
    </div>
  )
}
