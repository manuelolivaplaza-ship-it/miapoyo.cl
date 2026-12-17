"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  CircleCheckIcon,
  HourglassIcon,
  InboxIcon,
  MailCheckIcon,
  PencilLineIcon,
  RefreshCwIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import {
  daysUntil,
  fmtNumber,
  fmtRelative,
  offerStage,
  PIPELINE,
  type PanelApplication,
  type PanelData,
  type PanelOffer,
  type PanelView,
} from "./model"
import type { PanelActions } from "./workspace"
import { BTN_PRIMARY, BTN_SOFT, Card, CardTitle, MeterBar, PersonAvatar, StagePill } from "./ui"

export function OverviewView({ data, actions }: { data: PanelData; actions: PanelActions }) {
  const today = new Date().toISOString().slice(0, 10)
  const [now] = useState(() => Date.now())
  const stats = useMemo(() => {
    const stages = data.offers.map((o) => ({ offer: o, stage: offerStage(o, today) }))
    const live = stages.filter((s) => s.stage === "live")
    const views = data.offers.reduce((s, o) => s + (o.views || 0), 0)
    const apps = data.applications.length
    const weekAgo = now - 7 * 86_400_000
    const newThisWeek = data.applications.filter((a) => Date.parse(a.created_at) >= weekAgo).length
    const unseen = data.applications.filter((a) => a.status === "recibida").length
    const answered = data.applications.filter((a) => a.status !== "recibida").length
    const responseRate = apps > 0 ? Math.round((answered / apps) * 100) : null
    const byStatus = Object.fromEntries(PIPELINE.map((p) => [p.key, data.applications.filter((a) => a.status === p.key).length]))
    return { stages, live, views, apps, newThisWeek, unseen, responseRate, byStatus }
  }, [data.offers, data.applications, today, now])

  const employer = data.activeEmployer
  const firstSteps = [
    { done: data.offers.length > 0, label: "Publica tu primer aviso", hint: "Toma 3 minutos.", view: "publicar" as PanelView },
    {
      done: data.companyNote.trim().length > 0,
      label: "Presenta tu empresa",
      hint: "Dos líneas sobre quiénes son y cómo contratan.",
      view: "empresa" as PanelView,
    },
    {
      done: data.applications.some((a) => a.status !== "recibida"),
      label: "Responde a tus postulantes",
      hint: "Cambia su estado: la persona recibe la noticia.",
      view: "postulantes" as PanelView,
    },
    ...(employer && actions.can("manage_team")
      ? [{ done: false, label: "Invita a tu equipo", hint: "Reclutadores o jefaturas, cada uno con su rol.", view: "equipo" as PanelView }]
      : []),
  ]
  const stepsDone = firstSteps.filter((s) => s.done).length
  const showSteps = stepsDone < firstSteps.length && data.offers.length < 4

  return (
    <div className="space-y-5">
      {employer && employer.status === "pending_review" && <VerificationBanner data={data} liveCount={stats.live.length} />}
      {!employer && <LegacyBanner />}

      {/* Cifras principales */}
      <section aria-label="Cifras de tus avisos" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <Kpi
          label="Avisos publicados"
          value={fmtNumber(stats.live.length)}
          hint={data.offers.length > stats.live.length ? `de ${data.offers.length} en total` : "visibles ahora"}
          onClick={() => actions.go("avisos")}
        />
        <Kpi
          label="Personas que los vieron"
          value={fmtNumber(stats.views)}
          hint="visitas a tus avisos"
          onClick={() => actions.go("actividad")}
        />
        <Kpi
          label="Postulaciones"
          value={fmtNumber(stats.apps)}
          hint={stats.newThisWeek > 0 ? `+${stats.newThisWeek} esta semana` : "en todos tus avisos"}
          accent={stats.newThisWeek > 0}
          onClick={() => actions.go("postulantes")}
        />
        <Kpi
          label="Respondidas"
          value={stats.responseRate === null ? "—" : `${stats.responseRate}%`}
          hint={stats.unseen > 0 ? `${stats.unseen} esperan respuesta` : "estás al día"}
          onClick={() => actions.go("postulantes")}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <AttentionCard data={data} actions={actions} unseen={stats.unseen} />
        <PipelineCard byStatus={stats.byStatus} total={stats.apps} actions={actions} />
      </div>

      {showSteps && (
        <Card className="p-6 sm:p-7">
          <CardTitle
            title="Primeros pasos"
            hint={`${stepsDone} de ${firstSteps.length} listos. Con esto tu empresa queda lista para recibir buenos postulantes.`}
          />
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {firstSteps.map((step, i) => (
              <li key={step.label}>
                <button
                  type="button"
                  onClick={() => actions.go(step.view)}
                  className={cn(
                    "group flex h-full w-full flex-col rounded-2xl p-4 text-left transition-colors",
                    step.done ? "bg-[var(--app-mint-soft)]" : "bg-[#f4f5f7] hover:bg-[#eceef2]",
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span
                      className={cn(
                        "grid size-7 place-items-center rounded-full text-xs font-semibold",
                        step.done ? "bg-[var(--app-mint)] text-white" : "bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]",
                      )}
                    >
                      {step.done ? <CircleCheckIcon className="size-4" aria-hidden="true" /> : i + 1}
                    </span>
                    {!step.done && (
                      <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    )}
                  </span>
                  <span className={cn("mt-3 text-sm font-medium", step.done && "text-[#0b7a57]")}>{step.label}</span>
                  <span className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.done ? "Listo." : step.hint}</span>
                </button>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <TopOffersCard offers={data.offers} actions={actions} />
        <RecentApplicantsCard applications={data.applications} offers={data.offers} actions={actions} />
      </div>
    </div>
  )
}

function Kpi({
  label,
  value,
  hint,
  accent,
  onClick,
}: {
  label: string
  value: string
  hint: string
  accent?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} className="app-card group flex flex-col p-4 text-left transition-shadow hover:shadow-[0_12px_32px_-16px_rgb(16_24_40/0.25)] sm:p-6">
      <span className="flex items-start justify-between gap-2 text-[13px] text-muted-foreground">
        {label}
        <ArrowUpRightIcon className="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
      </span>
      <span className="mt-3 text-[1.75rem] leading-none font-medium tracking-[-0.03em] text-foreground tabular-nums sm:text-[2.25rem]">{value}</span>
      <span className={cn("mt-2 text-xs", accent ? "font-medium text-[#0b7a57]" : "text-muted-foreground")}>{hint}</span>
    </button>
  )
}

const RULE_MISSING_HINT: Record<string, string> = {
  rut_mod11: "Qué falta: ingresar un RUT válido (dígito verificador módulo 11).",
  corporate_email: "Qué falta: usar un correo corporativo propio de la empresa.",
  domain_website_match: "Qué falta: que el dominio del correo coincida con el sitio web declarado.",
  unique_domain: "Qué falta: revisión manual porque el dominio ya está asociado a otra empresa.",
  manual_toggle: "Qué falta: revisión manual por parte del equipo de MiApoyo.",
}

function VerificationBanner({ data, liveCount }: { data: PanelData; liveCount: number }) {
  const max = data.limits.unverifiedMaxOffers
  const employer = data.activeEmployer
  const reason = employer?.verification_reason?.trim()
  const missingHint = employer?.verification_rule ? RULE_MISSING_HINT[employer.verification_rule] : undefined
  const steps = [
    { label: "Correo confirmado", done: true, icon: MailCheckIcon },
    { label: "En revisión manual", done: false, current: true, icon: HourglassIcon },
    { label: "Verificada", done: false, icon: BadgeCheckIcon },
  ]
  return (
    <section
      aria-labelledby="verificacion-titulo"
      className="relative overflow-hidden rounded-[1.75rem] bg-[var(--app-ink)] p-6 text-white sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-[radial-gradient(circle,rgb(18_184_134/0.35),transparent_70%)]"
      />
      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[13px] text-white/60">
            <ShieldCheckIcon className="size-4" aria-hidden="true" />
            Verificación de empresa pendiente
          </p>
          <h2 id="verificacion-titulo" className="mt-2 text-xl font-medium tracking-[-0.01em] sm:text-2xl">
            Ya puedes publicar. Mientras verificamos, cada aviso pasa por revisión.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
            {reason || "Tu empresa quedó en revisión manual porque no cumplió las reglas de verificación automática."}
          </p>
          {missingHint && <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-white/65">{missingHint}</p>}
          <ol className="mt-5 flex flex-wrap items-center gap-2 text-[13px]">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3",
                    s.done ? "bg-white/12 text-white" : s.current ? "bg-white text-[var(--app-ink)]" : "text-white/50 ring-1 ring-white/15 ring-inset",
                  )}
                >
                  <s.icon className="size-3.5" aria-hidden="true" />
                  {s.label}
                </span>
                {i < steps.length - 1 && <span aria-hidden="true" className="h-px w-4 bg-white/25" />}
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-2xl bg-white/[0.07] p-5 ring-1 ring-white/10 ring-inset lg:w-64">
          <p className="text-[13px] text-white/60">Avisos activos mientras tanto</p>
          <p className="mt-1 text-3xl font-medium tabular-nums">
            {liveCount}
            <span className="text-lg text-white/45"> / {max}</span>
          </p>
          <MeterBar value={liveCount} max={max} color="var(--app-mint)" className="mt-3 bg-white/10" />
        </div>
      </div>
    </section>
  )
}

function LegacyBanner() {
  return (
    <section className="flex flex-col gap-4 rounded-[1.75rem] bg-white p-5 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--app-sky-soft)] text-[#0c6aa8]">
          <SparklesIcon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[15px] font-medium text-foreground">Registra tu empresa para usar todo el panel</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            Publica desde aquí, invita a tu equipo, sube avisos por Excel y busca talento. Es gratis.
          </p>
        </div>
      </div>
      <Link href="/empresas/registro" className={BTN_PRIMARY}>
        Registrar empresa
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </section>
  )
}

interface Attention {
  key: string
  icon: typeof InboxIcon
  tone: string
  title: string
  body: string
  cta: string
  run: () => void
}

function AttentionCard({ data, actions, unseen }: { data: PanelData; actions: PanelActions; unseen: number }) {
  const today = new Date().toISOString().slice(0, 10)
  const items: Attention[] = []

  if (unseen > 0 && actions.can("view_applications")) {
    items.push({
      key: "unseen",
      icon: InboxIcon,
      tone: "bg-[var(--app-sky-soft)] text-[#0c6aa8]",
      title: unseen === 1 ? "1 postulación nueva sin revisar" : `${unseen} postulaciones nuevas sin revisar`,
      body: "Responder rápido mejora tu reputación pública como empresa.",
      cta: "Revisar",
      run: () => actions.go("postulantes", { status: "recibida" }),
    })
  }
  for (const o of data.offers) {
    const stage = offerStage(o, today)
    const left = daysUntil(o.valid_through, today)
    if (stage === "live" && left !== null && left <= 7) {
      items.push({
        key: `exp-${o.id}`,
        icon: RefreshCwIcon,
        tone: "bg-[var(--app-orange-soft)] text-[#a4560a]",
        title: `“${o.title}” vence ${left <= 0 ? "hoy" : left === 1 ? "mañana" : `en ${left} días`}`,
        body: "Renuévalo para que siga recibiendo postulaciones.",
        cta: "Renovar",
        run: () => void actions.offerAction(o, "renew"),
      })
    }
    if (stage === "changes" || stage === "rejected") {
      items.push({
        key: `chg-${o.id}`,
        icon: PencilLineIcon,
        tone: "bg-[var(--app-rose-soft)] text-[#b4233a]",
        title: `“${o.title}” necesita cambios`,
        body: o.moderation_reason || "Revisa el comentario de moderación y edítalo.",
        cta: "Editar",
        run: () => actions.go("avisos", { offerId: o.id, edit: true }),
      })
    }
    if (stage === "draft") {
      items.push({
        key: `drf-${o.id}`,
        icon: SendIcon,
        tone: "bg-black/[0.05] text-foreground",
        title: `“${o.title}” sigue en borrador`,
        body: "Publícalo cuando esté listo. Nadie lo ve todavía.",
        cta: "Publicar",
        run: () => void actions.offerAction(o, "publish"),
      })
    }
  }

  return (
    <Card className="p-6 sm:p-7" aria-labelledby="atencion-titulo">
      <CardTitle id="atencion-titulo" title="Requiere tu atención" hint={items.length ? undefined : "Nada pendiente por ahora."} />
      {items.length === 0 ? (
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[var(--app-mint-soft)] p-4 text-sm text-[#0b7a57]">
          <CircleCheckIcon className="size-5 shrink-0" aria-hidden="true" />
          Estás al día: sin postulaciones por revisar ni avisos por vencer.
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-black/[0.06]">
          {items.slice(0, 5).map((item) => (
            <li key={item.key} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", item.tone)}>
                <item.icon className="size-[1.125rem]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.body}</span>
              </span>
              <button type="button" onClick={item.run} className={cn(BTN_SOFT, "min-h-9 px-3.5 text-[13px]")}>
                {item.cta}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function PipelineCard({
  byStatus,
  total,
  actions,
}: {
  byStatus: Record<string, number>
  total: number
  actions: PanelActions
}) {
  const max = Math.max(1, ...PIPELINE.map((p) => byStatus[p.key] ?? 0))
  return (
    <Card className="p-6 sm:p-7" aria-labelledby="proceso-titulo">
      <CardTitle
        id="proceso-titulo"
        title="Tu proceso de selección"
        hint={total > 0 ? `${fmtNumber(total)} personas postularon a tus avisos.` : "Aquí verás en qué etapa está cada postulante."}
        action={
          <button
            type="button"
            onClick={() => actions.go("postulantes")}
            aria-label="Abrir el tablero de postulantes"
            className="grid size-10 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-colors hover:bg-[var(--app-ink)] hover:text-white"
          >
            <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </button>
        }
      />
      <ul className="mt-5 space-y-3">
        {PIPELINE.map((step, i) => {
          const value = byStatus[step.key] ?? 0
          const pct = value ? Math.max(6, (value / max) * 100) : 0
          return (
            <li key={step.key}>
              <button type="button" onClick={() => actions.go("postulantes", { status: step.key })} className="group block w-full text-left">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-foreground">{step.label}</span>
                  <span className="text-muted-foreground tabular-nums">{value}</span>
                </span>
                <span className="mt-1.5 block h-5 overflow-hidden rounded-full bg-black/[0.05]" aria-hidden="true">
                  <span
                    className="bar-stripes bar-grow block h-full rounded-full transition-[filter] group-hover:brightness-110"
                    style={{ width: `${pct}%`, backgroundColor: step.color, ["--d" as string]: `${i * 70}ms` }}
                  />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function TopOffersCard({ offers, actions }: { offers: PanelOffer[]; actions: PanelActions }) {
  const today = new Date().toISOString().slice(0, 10)
  const top = [...offers]
    .filter((o) => offerStage(o, today) !== "draft")
    .sort((a, b) => b.direct_applications_count - a.direct_applications_count || b.views - a.views)
    .slice(0, 5)
  const maxApps = Math.max(1, ...top.map((o) => o.direct_applications_count))

  return (
    <Card className="p-6 sm:p-7" aria-labelledby="top-avisos-titulo">
      <CardTitle
        id="top-avisos-titulo"
        title="Tus avisos"
        hint="Ordenados por postulaciones."
        action={
          <button type="button" onClick={() => actions.go("avisos")} className={cn(BTN_SOFT, "min-h-9 px-3.5 text-[13px]")}>
            Ver todos
          </button>
        }
      />
      {top.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-[#f4f5f7] p-5 text-sm text-muted-foreground">
          Aún no tienes avisos publicados.{" "}
          <button type="button" onClick={() => actions.go("publicar")} className="font-medium text-foreground underline underline-offset-4">
            Publica el primero
          </button>
          .
        </div>
      ) : (
        <div className="mt-4 -mx-2 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="w-[46%] px-2 pb-2 font-normal">Aviso</th>
                <th scope="col" className="px-2 pb-2 text-right font-normal">Vistas</th>
                <th scope="col" className="w-36 px-2 pb-2 font-normal">Postulaciones</th>
                <th scope="col" className="px-2 pb-2 text-right font-normal">
                  <abbr title="Personas que hicieron clic en Postular por cada 100 visitas" className="no-underline">Conversión</abbr>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {top.map((o) => {
                const conv = o.views > 0 ? (o.apply_clicks / o.views) * 100 : null
                return (
                  <tr key={o.id}>
                    <td className="max-w-0 px-2 py-3">
                      <button
                        type="button"
                        onClick={() => actions.go("postulantes", { offerId: o.id })}
                        className="block max-w-full truncate text-left font-medium text-foreground hover:underline hover:underline-offset-4"
                      >
                        {o.title}
                      </button>
                      <StagePill stage={offerStage(o, today)} className="mt-1" />
                    </td>
                    <td className="px-2 py-3 text-right text-muted-foreground tabular-nums">{fmtNumber(o.views)}</td>
                    <td className="px-2 py-3">
                      <span className="flex items-center gap-2.5">
                        <MeterBar value={o.direct_applications_count} max={maxApps} color="var(--app-sky)" className="flex-1" />
                        <span className="w-6 text-right tabular-nums">{o.direct_applications_count}</span>
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right text-muted-foreground tabular-nums">
                      {conv === null ? "—" : `${conv.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function RecentApplicantsCard({
  applications,
  offers,
  actions,
}: {
  applications: PanelApplication[]
  offers: PanelOffer[]
  actions: PanelActions
}) {
  const titles = new Map(offers.map((o) => [o.id, o.title]))
  const recent = [...applications].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5)
  if (!actions.can("view_applications")) return null
  return (
    <Card className="p-6 sm:p-7" aria-labelledby="recientes-titulo">
      <CardTitle id="recientes-titulo" title="Postulantes recientes" />
      {recent.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-[#f4f5f7] p-5 text-sm text-muted-foreground">
          Cuando alguien postule a tus avisos aparecerá aquí, con su CV listo para revisar.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-black/[0.06]">
          {recent.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => actions.go("postulantes", { applicationId: a.id })}
                className="flex w-full items-center gap-3 rounded-xl py-3 text-left transition-colors hover:bg-black/[0.02]"
              >
                <PersonAvatar name={a.applicant_name} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">{a.applicant_name}</span>
                    {a.status === "recibida" && <span aria-label="Nueva" className="size-1.5 shrink-0 rounded-full bg-[var(--app-sky)]" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{titles.get(a.offer_id) ?? "Aviso"}</span>
                </span>
                <span className="shrink-0 text-right">
                  {typeof a.match_score === "number" && (
                    <span className="block text-xs font-medium text-foreground tabular-nums">{a.match_score}% calce</span>
                  )}
                  <span className="block text-xs text-muted-foreground">{fmtRelative(a.created_at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
