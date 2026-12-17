"use client"

import {
  ArchiveIcon,
  BriefcaseBusinessIcon,
  CopyIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  EyeIcon,
  MapPinIcon,
  PauseIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SendIcon,
  UsersRoundIcon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import {
  CONTRACT_LABEL,
  daysUntil,
  fmtDate,
  fmtNumber,
  fmtSalary,
  isManagedOffer,
  MODALITY_LABEL,
  OFFER_FILTERS,
  offerStage,
  offerToDraft,
  SCHEDULE_LABEL,
  STAGE_META,
  type OfferAction,
  type OfferDraft,
  type OfferFilter,
  type PanelData,
  type PanelOffer,
} from "./model"
import { OfferFields, type RegionOption } from "./offer-form"
import { BTN_PRIMARY, BTN_SOFT, Card, EmptyState, ICON_BTN, INPUT, Segmented, Sheet, StagePill } from "./ui"
import type { PanelActions } from "./workspace"

function formatOfferForPortals(offer: PanelOffer, regions: RegionOption[]): string {
  const regionName = regions.find((r) => r.slug === offer.region_slug)?.name ?? offer.region_slug
  const location =
    offer.modality === "remoto"
      ? "Remoto"
      : [offer.comuna?.trim(), regionName].filter(Boolean).join(", ") || "Chile"
  const salary = offer.show_salary !== false ? fmtSalary(offer.salary) : null
  const modalityLabel = offer.modality ? (MODALITY_LABEL[offer.modality] ?? offer.modality) : null
  const scheduleLabel =
    offer.schedule && offer.schedule in SCHEDULE_LABEL
      ? SCHEDULE_LABEL[offer.schedule as keyof typeof SCHEDULE_LABEL]
      : offer.schedule
  const contractLabel =
    offer.contract && offer.contract in CONTRACT_LABEL
      ? CONTRACT_LABEL[offer.contract as keyof typeof CONTRACT_LABEL]
      : offer.contract

  const lines = [
    offer.title.trim(),
    `Empresa: ${offer.company}`,
    `Ubicación: ${location}`,
    ...(modalityLabel ? [`Modalidad: ${modalityLabel}`] : []),
    ...(scheduleLabel ? [`Jornada: ${scheduleLabel}`] : []),
    ...(contractLabel ? [`Contrato: ${contractLabel}`] : []),
    ...(salary ? [`Sueldo: ${salary}`] : []),
    "",
    offer.description.trim(),
  ]
  if (offer.skills && offer.skills.length > 0) {
    lines.push("", `Habilidades: ${offer.skills.join(", ")}`)
  }
  lines.push("", `Postula aquí: https://miapoyo.cl/empleos/aviso/${encodeURIComponent(offer.id)}`)
  return lines.join("\n")
}

export function OffersView({
  data,
  actions,
  regions,
  focusOfferId,
  openEdit,
}: {
  data: PanelData
  actions: PanelActions
  regions: RegionOption[]
  focusOfferId?: string | null
  openEdit?: boolean
}) {
  const today = new Date().toISOString().slice(0, 10)
  const [filter, setFilter] = useState<OfferFilter>("todos")
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<PanelOffer | null>(() =>
    openEdit && focusOfferId ? (data.offers.find((o) => o.id === focusOfferId) ?? null) : null,
  )

  const withStage = useMemo(() => data.offers.map((o) => ({ offer: o, stage: offerStage(o, today) })), [data.offers, today])
  const counts = useMemo(
    () =>
      Object.fromEntries(
        OFFER_FILTERS.map((f) => [f.key, f.stages ? withStage.filter((x) => f.stages!.includes(x.stage)).length : withStage.length]),
      ) as Record<OfferFilter, number>,
    [withStage],
  )
  const q = query.trim().toLowerCase()
  const visible = withStage.filter((x) => {
    const f = OFFER_FILTERS.find((ff) => ff.key === filter)!
    if (f.stages && !f.stages.includes(x.stage)) return false
    return !q || x.offer.title.toLowerCase().includes(q) || (x.offer.comuna ?? "").toLowerCase().includes(q)
  })
  const maxViews = Math.max(1, ...data.offers.map((o) => o.views))
  const canManage = actions.can("manage_offers")

  if (data.offers.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={BriefcaseBusinessIcon}
          title="Todavía no tienes avisos"
          body="Publica tu primer aviso en unos minutos. Verás aquí cuántas personas lo ven y postulan."
          action={
            canManage ? (
              <button type="button" onClick={() => actions.go("publicar")} className={BTN_PRIMARY}>
                <PlusIcon className="size-4" aria-hidden="true" />
                Publicar aviso
              </button>
            ) : undefined
          }
        />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          label="Filtrar avisos"
          value={filter}
          onChange={setFilter}
          options={OFFER_FILTERS.map((f) => ({ value: f.key, label: f.label, count: counts[f.key] }))}
        />
        <div className="relative lg:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por cargo o comuna"
            aria-label="Buscar avisos"
            className={cn(INPUT, "bg-white pl-10")}
          />
        </div>
      </div>

      <Card as="div" className="overflow-hidden">
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No hay avisos con ese filtro.</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {visible.map(({ offer, stage }) => (
              <OfferRow
                key={offer.id}
                offer={offer}
                stage={stage}
                today={today}
                maxViews={maxViews}
                highlight={offer.id === focusOfferId}
                canManage={canManage}
                maxRenewals={data.limits.maxRenewals}
                onApplicants={() => actions.go("postulantes", { offerId: offer.id })}
                onEdit={() => setEditing(offer)}
                onAction={(a) => actions.offerAction(offer, a)}
                onCopyForPortals={async () => {
                  try {
                    await navigator.clipboard.writeText(formatOfferForPortals(offer, regions))
                    actions.notify("Texto copiado para pegar en otros portales.", "success")
                  } catch {
                    actions.notify("No pudimos copiar al portapapeles.", "error")
                  }
                }}
              />
            ))}
          </ul>
        )}
      </Card>

      <EditOfferSheet
        offer={editing}
        regions={regions}
        onClose={() => setEditing(null)}
        onSave={async (draft) => {
          if (!editing) return false
          const ok = await actions.editOffer(editing, draft)
          if (ok) setEditing(null)
          return ok
        }}
      />
    </div>
  )
}

function OfferRow({
  offer,
  stage,
  today,
  maxViews,
  highlight,
  canManage,
  maxRenewals,
  onApplicants,
  onEdit,
  onAction,
  onCopyForPortals,
}: {
  offer: PanelOffer
  stage: ReturnType<typeof offerStage>
  today: string
  maxViews: number
  highlight: boolean
  canManage: boolean
  maxRenewals: number
  onApplicants: () => void
  onEdit: () => void
  onAction: (a: OfferAction) => Promise<boolean>
  onCopyForPortals: () => void
}) {
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [highlight])

  const left = daysUntil(offer.valid_through, today)
  const place = offer.modality === "remoto" ? "Remoto" : [offer.comuna, offer.modality ? MODALITY_LABEL[offer.modality] : null].filter(Boolean).join(" · ")
  const salary = fmtSalary(offer.salary)
  const conv = offer.views > 0 ? (offer.apply_clicks / offer.views) * 100 : null
  const managed = isManagedOffer(offer)
  const renewalsLeft = managed ? Math.max(0, maxRenewals - (offer.renewal_count ?? 0)) : null

  const menu: Array<{ key: string; label: string; icon: typeof PencilIcon; run: () => void; danger?: boolean }> = []
  menu.push({ key: "copy-portals", label: "Copiar para otros portales", icon: CopyIcon, run: onCopyForPortals })
  if (canManage) {
    menu.push({ key: "edit", label: "Editar aviso", icon: PencilIcon, run: onEdit })
    if (stage === "live" || stage === "expired") {
      if (renewalsLeft === null || renewalsLeft > 0)
        menu.push({
          key: "renew",
          label: renewalsLeft === null ? "Renovar vigencia" : `Renovar vigencia (${renewalsLeft} disponibles)`,
          icon: RefreshCwIcon,
          run: () => void onAction("renew"),
        })
    }
    if (managed && stage === "live") menu.push({ key: "pause", label: "Pausar", icon: PauseIcon, run: () => void onAction("pause") })
    if (managed && (stage === "draft" || stage === "paused"))
      menu.push({ key: "publish", label: stage === "draft" ? "Publicar" : "Volver a publicar", icon: SendIcon, run: () => void onAction("publish") })
    if (stage !== "closed" && stage !== "expired")
      menu.push({ key: "close", label: managed ? "Cerrar: vacante cubierta" : "Cerrar aviso", icon: ArchiveIcon, run: () => void onAction("close"), danger: true })
  }

  return (
    <li
      ref={ref}
      className={cn(
        "grid gap-4 p-5 transition-colors sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center",
        highlight && "bg-[var(--app-sky-soft)]/50",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StagePill stage={stage} />
          {stage === "live" && left !== null && (
            <span className={cn("text-xs", left <= 7 ? "font-medium text-[#a4560a]" : "text-muted-foreground")}>
              {left <= 0 ? "Vence hoy" : left === 1 ? "Vence mañana" : `Vence en ${left} días`}
            </span>
          )}
          {stage === "draft" && <span className="text-xs text-muted-foreground">Creado el {fmtDate(offer.date_posted)}</span>}
        </div>
        <h3 className="mt-2 truncate text-[15px] font-medium tracking-[-0.01em] text-foreground sm:text-base">{offer.title}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {place}
            </span>
          )}
          {offer.schedule && offer.schedule in SCHEDULE_LABEL && <span>{SCHEDULE_LABEL[offer.schedule as keyof typeof SCHEDULE_LABEL]}</span>}
          {salary && <span className="text-foreground/80">{salary}</span>}
        </p>
        {(stage === "changes" || stage === "rejected") && offer.moderation_reason && (
          <p className="mt-2 rounded-xl bg-[var(--app-rose-soft)] px-3 py-2 text-xs leading-relaxed text-[#b4233a]">
            Moderación: {offer.moderation_reason}
          </p>
        )}
        {(stage === "review" || stage === "unconfirmed") && (
          <p className="mt-2 text-xs text-muted-foreground">{STAGE_META[stage].hint}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:flex-nowrap">
        <dl className="flex gap-6 text-sm">
          <div className="min-w-16">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <EyeIcon className="size-3.5" aria-hidden="true" />
              Vistas
            </dt>
            <dd className="mt-0.5 font-medium text-foreground tabular-nums">{fmtNumber(offer.views)}</dd>
            <span aria-hidden="true" className="mt-1.5 block h-1 w-16 overflow-hidden rounded-full bg-black/[0.06]">
              <span className="block h-full rounded-full bg-[var(--app-ink)]/70" style={{ width: `${Math.min(100, (offer.views / maxViews) * 100)}%` }} />
            </span>
          </div>
          <div className="min-w-16">
            <dt className="text-xs text-muted-foreground">Postulaciones</dt>
            <dd className="mt-0.5 font-medium text-foreground tabular-nums">{fmtNumber(offer.direct_applications_count)}</dd>
          </div>
          <div className="hidden min-w-16 sm:block">
            <dt className="text-xs text-muted-foreground">Conversión</dt>
            <dd className="mt-0.5 font-medium text-foreground tabular-nums">
              {conv === null ? "—" : `${conv.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`}
            </dd>
          </div>
        </dl>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onApplicants} className={cn(BTN_SOFT, "min-h-9 px-3.5 text-[13px]")}>
            <UsersRoundIcon className="size-4" aria-hidden="true" />
            Postulantes
          </button>
          {stage === "live" && (
            <a
              href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver “${offer.title}” como lo ven las personas (se abre en otra pestaña)`}
              className={ICON_BTN}
            >
              <ExternalLinkIcon className="size-4" aria-hidden="true" />
            </a>
          )}
          {menu.length > 0 && <RowMenu label={`Acciones para “${offer.title}”`} items={menu} />}
        </div>
      </div>
    </li>
  )
}

/** Menú de acciones de una fila: se abre bajo el botón, se cierra con Escape o al hacer clic fuera. */
function RowMenu({
  label,
  items,
}: {
  label: string
  items: Array<{ key: string; label: string; icon: typeof PencilIcon; run: () => void; danger?: boolean }>
}) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    wrap.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus()
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(ICON_BTN, open && "bg-black/[0.06] text-foreground")}
      >
        <EllipsisIcon className="size-5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={(e) => {
            const els = [...(wrap.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])]
            const i = els.indexOf(document.activeElement as HTMLButtonElement)
            if (e.key === "ArrowDown") {
              e.preventDefault()
              els[(i + 1) % els.length]?.focus()
            } else if (e.key === "ArrowUp") {
              e.preventDefault()
              els[(i - 1 + els.length) % els.length]?.focus()
            }
          }}
          className="absolute top-full right-0 z-30 mt-1.5 w-64 rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.25),0_0_0_1px_rgb(0_0_0/0.06)]"
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.run()
              }}
              className={cn(
                "flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm outline-none transition-colors focus-visible:bg-black/[0.05]",
                item.danger ? "text-[#b4233a] hover:bg-[var(--app-rose-soft)]" : "text-foreground hover:bg-black/[0.04]",
              )}
            >
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function EditOfferSheet({
  offer,
  regions,
  onClose,
  onSave,
}: {
  offer: PanelOffer | null
  regions: RegionOption[]
  onClose: () => void
  onSave: (draft: OfferDraft) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<OfferDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const [lastId, setLastId] = useState<string | null>(null)
  if ((offer?.id ?? null) !== lastId) {
    setLastId(offer?.id ?? null)
    setDraft(offer ? offerToDraft(offer) : null)
  }
  const legacy = offer ? !isManagedOffer(offer) : false
  const stage = offer ? offerStage(offer) : null
  const resubmits = legacy || stage === "changes" || stage === "rejected"

  return (
    <Sheet
      open={Boolean(offer)}
      onClose={onClose}
      wide
      title="Editar aviso"
      subtitle={offer ? offer.title : undefined}
      footer={
        <>
          <p className="mr-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
            {resubmits ? "Al guardar, el aviso vuelve a revisión antes de mostrarse." : "Los cambios se aplican al guardar."}
          </p>
          <button type="button" onClick={onClose} className={BTN_SOFT}>
            Cancelar
          </button>
          <button
            type="submit"
            form="edit-offer-form"
            disabled={busy}
            className={BTN_PRIMARY}
          >
            {busy ? "Guardando…" : "Guardar cambios"}
          </button>
        </>
      }
    >
      {draft && (
        <form
          id="edit-offer-form"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            await onSave(draft)
            setBusy(false)
          }}
        >
          <OfferFields draft={draft} onChange={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} regions={regions} variant={legacy ? "legacy" : "full"} />
        </form>
      )}
    </Sheet>
  )
}
