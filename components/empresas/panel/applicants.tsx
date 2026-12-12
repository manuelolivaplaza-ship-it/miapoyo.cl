"use client"

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns3Icon,
  DownloadIcon,
  InboxIcon,
  ListIcon,
  MailIcon,
  PhoneIcon,
  PrinterIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react"
import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import {
  fmtRelative,
  PIPELINE,
  pipelineMeta,
  readCv,
  type ApplicationStatus,
  type CvView,
  type PanelApplication,
  type PanelData,
} from "./model"
import { BTN_SOFT, Card, EmptyState, INPUT, PersonAvatar, Segmented, Sheet } from "./ui"
import type { PanelActions } from "./workspace"

type Layout = "tablero" | "lista"

export function ApplicantsView({
  data,
  actions,
  initialOfferId,
  initialStatus,
  initialApplicationId,
}: {
  data: PanelData
  actions: PanelActions
  initialOfferId?: string | null
  initialStatus?: string | null
  initialApplicationId?: string | null
}) {
  const [offerId, setOfferId] = useState(initialOfferId ?? "")
  const [status, setStatus] = useState<ApplicationStatus | "">(
    PIPELINE.some((p) => p.key === initialStatus) ? (initialStatus as ApplicationStatus) : "",
  )
  const [query, setQuery] = useState("")
  const [layout, setLayout] = useState<Layout>("tablero")
  const [openId, setOpenId] = useState<string | null>(initialApplicationId ?? null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<ApplicationStatus | null>(null)

  const titles = useMemo(() => new Map(data.offers.map((o) => [o.id, o.title])), [data.offers])
  const offersWithApps = data.offers.filter((o) => data.applications.some((a) => a.offer_id === o.id))
  const q = query.trim().toLowerCase()
  const filtered = useMemo(
    () =>
      data.applications
        .filter((a) => !offerId || a.offer_id === offerId)
        .filter((a) => !q || a.applicant_name.toLowerCase().includes(q) || a.applicant_email.toLowerCase().includes(q))
        .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0) || Date.parse(b.created_at) - Date.parse(a.created_at)),
    [data.applications, offerId, q],
  )
  const listRows = status ? filtered.filter((a) => a.status === status) : filtered
  const canUpdate = actions.can("update_applications")

  const navList = layout === "lista" ? listRows : PIPELINE.flatMap((p) => filtered.filter((a) => a.status === p.key))
  const openIndex = openId ? navList.findIndex((a) => a.id === openId) : -1
  const open = openIndex >= 0 ? navList[openIndex] : (data.applications.find((a) => a.id === openId) ?? null)

  if (data.applications.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={InboxIcon}
          title="Aún no llegan postulaciones"
          body="Cuando alguien postule en 1 clic a tus avisos, aparecerá aquí con su CV. Te avisaremos por correo."
          action={
            actions.can("manage_offers") ? (
              <button type="button" onClick={() => actions.go("avisos")} className={BTN_SOFT}>
                Ver mis avisos
              </button>
            ) : undefined
          }
        />
      </Card>
    )
  }

  async function move(app: PanelApplication, next: ApplicationStatus) {
    if (app.status === next) return
    await actions.setApplicationStatus(app, next)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={offerId}
            onChange={(e) => setOfferId(e.target.value)}
            aria-label="Filtrar por aviso"
            className={cn(INPUT, "bg-white sm:w-72")}
          >
            <option value="">Todos los avisos ({data.applications.length})</option>
            {offersWithApps.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} ({data.applications.filter((a) => a.offer_id === o.id).length})
              </option>
            ))}
          </select>
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o correo"
              aria-label="Buscar postulantes"
              className={cn(INPUT, "bg-white pl-10")}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            label="Vista de postulantes"
            value={layout}
            onChange={setLayout}
            options={[
              {
                value: "tablero",
                label: (
                  <>
                    <Columns3Icon className="size-4" aria-hidden="true" />
                    Tablero
                  </>
                ),
              },
              {
                value: "lista",
                label: (
                  <>
                    <ListIcon className="size-4" aria-hidden="true" />
                    Lista
                  </>
                ),
              },
            ]}
          />
          <ExportButton data={data} actions={actions} />
        </div>
      </div>

      {layout === "tablero" ? (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          <div className="grid min-w-[62rem] grid-cols-5 gap-3">
            {PIPELINE.map((col) => {
              const items = filtered.filter((a) => a.status === col.key)
              const isTarget = dropTarget === col.key && dragId !== null
              return (
                <section
                  key={col.key}
                  aria-label={`${col.label}: ${items.length}`}
                  onDragOver={(e) => {
                    if (!canUpdate || !dragId) return
                    e.preventDefault()
                    setDropTarget(col.key)
                  }}
                  onDragLeave={() => setDropTarget((t) => (t === col.key ? null : t))}
                  onDrop={(e) => {
                    e.preventDefault()
                    const app = data.applications.find((a) => a.id === dragId)
                    setDragId(null)
                    setDropTarget(null)
                    if (app) void move(app, col.key)
                  }}
                  className={cn(
                    "flex min-h-[24rem] flex-col rounded-[1.5rem] p-2 transition-colors",
                    isTarget ? "bg-white/90 shadow-[inset_0_0_0_2px_var(--app-ink)]" : "bg-black/[0.035]",
                  )}
                >
                  <header className="flex items-center justify-between px-2.5 pt-1.5 pb-2.5">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-foreground">
                      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: col.color }} />
                      {col.label}
                    </span>
                    <span className="rounded-full bg-white px-2 text-xs text-muted-foreground tabular-nums">{items.length}</span>
                  </header>
                  <ul className="flex flex-1 flex-col gap-2">
                    {items.map((a) => (
                      <li key={a.id}>
                        <ApplicantCard
                          app={a}
                          offerTitle={offerId ? null : (titles.get(a.offer_id) ?? null)}
                          draggable={canUpdate}
                          dragging={dragId === a.id}
                          onDragStart={() => setDragId(a.id)}
                          onDragEnd={() => {
                            setDragId(null)
                            setDropTarget(null)
                          }}
                          onOpen={() => setOpenId(a.id)}
                        />
                      </li>
                    ))}
                    {items.length === 0 && (
                      <li className="grid flex-1 place-items-center rounded-2xl border border-dashed border-black/10 p-4 text-center text-xs text-muted-foreground">
                        {canUpdate ? "Arrastra aquí" : "Sin postulantes"}
                      </li>
                    )}
                  </ul>
                </section>
              )
            })}
          </div>
        </div>
      ) : (
        <Card as="div" className="overflow-hidden">
          <div className="flex flex-wrap gap-1.5 border-b border-black/[0.06] p-4">
            <Segmented
              label="Filtrar por etapa"
              value={status}
              onChange={setStatus}
              options={[{ value: "" as const, label: "Todas", count: filtered.length }, ...PIPELINE.map((p) => ({ value: p.key, label: p.label, count: filtered.filter((a) => a.status === p.key).length }))]}
            />
          </div>
          {listRows.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No hay postulantes en esta etapa.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {listRows.map((a) => {
                const meta = pipelineMeta(a.status)
                const cv = readCv(a.cv_payload)
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(a.id)}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02] sm:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]"
                    >
                      <PersonAvatar name={a.applicant_name} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">{a.applicant_name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{cv?.role || a.applicant_email}</span>
                      </span>
                      <span className="hidden truncate text-[13px] text-muted-foreground sm:block">{titles.get(a.offer_id) ?? "Aviso"}</span>
                      <span className="hidden text-xs text-muted-foreground sm:block">{fmtRelative(a.created_at)}</span>
                      <span
                        className="inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap"
                        style={{ backgroundColor: meta.soft, color: "var(--foreground)" }}
                      >
                        <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                        {meta.short}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      <ApplicantSheet
        app={open}
        offerTitle={open ? (titles.get(open.offer_id) ?? "Aviso") : ""}
        position={openIndex >= 0 ? { index: openIndex, total: navList.length } : null}
        canUpdate={canUpdate}
        onClose={() => setOpenId(null)}
        onPrev={openIndex > 0 ? () => setOpenId(navList[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < navList.length - 1 ? () => setOpenId(navList[openIndex + 1].id) : undefined}
        onStatus={(s) => (open ? move(open, s) : undefined)}
      />
    </div>
  )
}

function ApplicantCard({
  app,
  offerTitle,
  draggable,
  dragging,
  onDragStart,
  onDragEnd,
  onOpen,
}: {
  app: PanelApplication
  offerTitle: string | null
  draggable: boolean
  dragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onOpen: () => void
}) {
  const cv = readCv(app.cv_payload)
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move"
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      className={cn(
        "w-full rounded-2xl bg-white p-3.5 text-left shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition-[box-shadow,opacity,transform] hover:shadow-[0_10px_24px_-14px_rgb(16_24_40/0.35)]",
        draggable && "cursor-grab active:cursor-grabbing",
        dragging && "rotate-1 opacity-50",
      )}
    >
      <span className="flex items-start gap-2.5">
        <PersonAvatar name={app.applicant_name} className="size-8 text-[11px]" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-medium text-foreground">{app.applicant_name}</span>
            {app.status === "recibida" && <span aria-label="Nueva" className="size-1.5 shrink-0 rounded-full bg-[var(--app-sky)]" />}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{cv?.role || "Sin cargo en el CV"}</span>
        </span>
      </span>
      {offerTitle && <span className="mt-2.5 block truncate text-xs text-muted-foreground">{offerTitle}</span>}
      <span className="mt-2.5 flex items-center justify-between gap-2 text-xs">
        {typeof app.match_score === "number" ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-medium whitespace-nowrap tabular-nums",
              app.match_score >= 80 ? "bg-[var(--app-mint-soft)] text-[#0b7a57]" : "bg-black/[0.05] text-foreground",
            )}
          >
            <SparklesIcon className="size-3" aria-hidden="true" />
            {app.match_score}% calce
          </span>
        ) : (
          <span />
        )}
        <span className="truncate text-muted-foreground">{fmtRelative(app.created_at)}</span>
      </span>
    </button>
  )
}

function ApplicantSheet({
  app,
  offerTitle,
  position,
  canUpdate,
  onClose,
  onPrev,
  onNext,
  onStatus,
}: {
  app: PanelApplication | null
  offerTitle: string
  position: { index: number; total: number } | null
  canUpdate: boolean
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onStatus: (s: ApplicationStatus) => void
}) {
  const cv = app ? readCv(app.cv_payload) : null
  return (
    <Sheet
      open={Boolean(app)}
      onClose={onClose}
      wide
      title={app?.applicant_name ?? ""}
      subtitle={
        app ? (
          <span>
            Postuló a <span className="text-foreground">{offerTitle}</span> · {fmtRelative(app.created_at)}
          </span>
        ) : undefined
      }
      footer={
        app ? (
          <>
            {position && (
              <span className="mr-auto text-xs text-muted-foreground tabular-nums">
                {position.index + 1} de {position.total}
              </span>
            )}
            <button type="button" onClick={onPrev} disabled={!onPrev} className={BTN_SOFT} aria-label="Postulante anterior">
              <ChevronLeftIcon className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Anterior</span>
            </button>
            <button type="button" onClick={onNext} disabled={!onNext} className={BTN_SOFT} aria-label="Siguiente postulante">
              <span className="hidden sm:inline">Siguiente</span>
              <ChevronRightIcon className="size-4" aria-hidden="true" />
            </button>
          </>
        ) : undefined
      }
    >
      {app && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <a href={`mailto:${app.applicant_email}?subject=${encodeURIComponent(`Tu postulación: ${offerTitle}`)}`} className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
              <MailIcon className="size-4" aria-hidden="true" />
              Escribir
            </a>
            {app.applicant_phone && (
              <a href={`tel:${app.applicant_phone.replace(/\s+/g, "")}`} className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
                <PhoneIcon className="size-4" aria-hidden="true" />
                Llamar
              </a>
            )}
            {cv && (
              <button type="button" onClick={() => printCv(app, cv, offerTitle)} className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
                <PrinterIcon className="size-4" aria-hidden="true" />
                Imprimir o guardar PDF
              </button>
            )}
            {typeof app.match_score === "number" && (
              <span className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--app-mint-soft)] px-3 text-[13px] font-medium text-[#0b7a57] tabular-nums">
                <SparklesIcon className="size-4" aria-hidden="true" />
                {app.match_score}% de calce con el aviso
              </span>
            )}
          </div>

          <section aria-labelledby="etapa-titulo" className="rounded-2xl bg-[#f4f5f7] p-4">
            <h3 id="etapa-titulo" className="text-[13px] font-medium text-foreground">
              Etapa del proceso
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {canUpdate ? "Al cambiarla, la persona ve en qué va su postulación." : "Tu rol puede ver, pero no cambiar la etapa."}
            </p>
            <div role="radiogroup" aria-labelledby="etapa-titulo" className="mt-3 flex flex-wrap gap-1.5">
              {PIPELINE.map((p) => {
                const active = app.status === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={!canUpdate}
                    onClick={() => onStatus(p.key)}
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed",
                      active ? "bg-[var(--app-ink)] text-white" : "bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.25)]",
                    )}
                  >
                    <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: active ? "#fff" : p.color }} />
                    {p.short}
                  </button>
                )
              })}
            </div>
          </section>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Correo</dt>
              <dd className="mt-0.5 break-all text-foreground">{app.applicant_email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Teléfono</dt>
              <dd className="mt-0.5 text-foreground">{app.applicant_phone || "No informado"}</dd>
            </div>
            {cv?.location && (
              <div>
                <dt className="text-xs text-muted-foreground">Vive en</dt>
                <dd className="mt-0.5 text-foreground">{cv.location}</dd>
              </div>
            )}
          </dl>

          {app.cover_message && (
            <section>
              <h3 className="text-[13px] font-medium text-foreground">Su mensaje</h3>
              <p className="mt-2 rounded-2xl bg-[var(--app-sky-soft)]/60 p-4 text-sm leading-relaxed whitespace-pre-line text-foreground/90">
                {app.cover_message}
              </p>
            </section>
          )}

          {cv ? <CvBlock cv={cv} /> : <p className="rounded-2xl bg-[#f4f5f7] p-4 text-sm text-muted-foreground">Postuló sin adjuntar un CV de MiApoyo.</p>}
        </div>
      )}
    </Sheet>
  )
}

function CvBlock({ cv }: { cv: CvView }) {
  return (
    <section aria-labelledby="cv-titulo" className="space-y-5">
      <h3 id="cv-titulo" className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
        Currículum
      </h3>
      {(cv.role || cv.profile) && (
        <div>
          {cv.role && <p className="text-[15px] font-medium text-foreground">{cv.role}</p>}
          {cv.profile && <p className="mt-1 text-sm leading-relaxed text-foreground/80">{cv.profile}</p>}
        </div>
      )}
      {cv.experience.length > 0 && (
        <div>
          <h4 className="text-[13px] font-medium text-foreground">Experiencia</h4>
          <ol className="mt-3 space-y-4 border-l border-black/10 pl-4">
            {cv.experience.map((e, i) => (
              <li key={i} className="relative">
                <span aria-hidden="true" className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-[var(--app-ink)] ring-4 ring-white" />
                <p className="text-sm font-medium text-foreground">
                  {e.title}
                  {e.organization && <span className="font-normal text-muted-foreground"> · {e.organization}</span>}
                </p>
                {e.period && <p className="text-xs text-muted-foreground">{e.period}</p>}
                {e.description && <p className="mt-1 text-[13px] leading-relaxed text-foreground/80">{e.description}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
      {cv.education.length > 0 && (
        <div>
          <h4 className="text-[13px] font-medium text-foreground">Educación</h4>
          <ul className="mt-2 space-y-1.5 text-sm">
            {cv.education.map((e, i) => (
              <li key={i}>
                <span className="text-foreground">{e.title}</span>
                <span className="text-muted-foreground">
                  {e.organization ? ` · ${e.organization}` : ""}
                  {e.period ? ` · ${e.period}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {cv.skills.length > 0 && (
        <div>
          <h4 className="text-[13px] font-medium text-foreground">Habilidades</h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cv.skills.map((s) => (
              <span key={s} className="rounded-full px-2.5 py-1 text-xs text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}
      {cv.languages.length > 0 && (
        <div>
          <h4 className="text-[13px] font-medium text-foreground">Idiomas</h4>
          <p className="mt-1 text-sm text-foreground/80">{cv.languages.join(" · ")}</p>
        </div>
      )}
    </section>
  )
}

function ExportButton({ data, actions }: { data: PanelData; actions: PanelActions }) {
  if (actions.isDemo) return null
  if (data.activeEmployer) {
    return (
      <a href="/api/empresas/panel/estadisticas?tipo=postulaciones&formato=csv" className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
        <DownloadIcon className="size-4" aria-hidden="true" />
        Exportar
      </a>
    )
  }
  return (
    <button
      type="button"
      onClick={() => {
        const blob = new Blob([JSON.stringify(data.applications, null, 2)], { type: "application/json" })
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `postulaciones-${data.companySlug ?? "empresa"}.json`
        link.click()
        URL.revokeObjectURL(url)
      }}
      className={cn(BTN_SOFT, "min-h-9 text-[13px]")}
    >
      <DownloadIcon className="size-4" aria-hidden="true" />
      Exportar
    </button>
  )
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

/** Abre el CV en una ventana limpia para imprimirlo o guardarlo como PDF. */
function printCv(app: PanelApplication, cv: CvView, offerTitle: string) {
  const w = window.open("", "_blank", "width=820,height=1000")
  if (!w) return
  const section = (title: string, body: string) => (body ? `<h2>${esc(title)}</h2>${body}` : "")
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(app.applicant_name)} · CV</title>
<style>body{font:14px/1.55 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#111;max-width:720px;margin:40px auto;padding:0 24px}
h1{font-size:26px;margin:0}h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#666;margin:28px 0 8px;border-bottom:1px solid #e5e5e5;padding-bottom:6px}
.muted{color:#666}.item{margin:0 0 12px}.item b{font-weight:600}.tags span{display:inline-block;border:1px solid #ddd;border-radius:999px;padding:2px 10px;margin:0 6px 6px 0;font-size:12px}
footer{margin-top:36px;font-size:11px;color:#999}@media print{body{margin:0 auto}}</style></head><body>
<h1>${esc(app.applicant_name)}</h1>
<p class="muted">${esc([cv.role, cv.location].filter(Boolean).join(" · "))}<br>${esc(app.applicant_email)}${app.applicant_phone ? ` · ${esc(app.applicant_phone)}` : ""}</p>
${section("Perfil", cv.profile ? `<p>${esc(cv.profile)}</p>` : "")}
${section("Experiencia", cv.experience.map((e) => `<div class="item"><b>${esc(e.title)}</b>${e.organization ? ` · ${esc(e.organization)}` : ""}<br><span class="muted">${esc(e.period)}</span>${e.description ? `<br>${esc(e.description)}` : ""}</div>`).join(""))}
${section("Educación", cv.education.map((e) => `<div class="item"><b>${esc(e.title)}</b>${e.organization ? ` · ${esc(e.organization)}` : ""} <span class="muted">${esc(e.period)}</span></div>`).join(""))}
${section("Habilidades", cv.skills.length ? `<div class="tags">${cv.skills.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : "")}
${section("Idiomas", cv.languages.length ? `<p>${esc(cv.languages.join(" · "))}</p>` : "")}
${app.cover_message ? section("Mensaje", `<p>${esc(app.cover_message)}</p>`) : ""}
<footer>Postulación a “${esc(offerTitle)}” recibida en MiApoyo.cl</footer>
<script>window.onload=function(){window.print()}</script></body></html>`
  w.document.open()
  w.document.write(html)
  w.document.close()
}
