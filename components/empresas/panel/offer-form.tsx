"use client"

import { BuildingIcon, CircleCheckIcon, CircleDashedIcon, MapPinIcon, PlusIcon, WalletIcon, XIcon } from "lucide-react"
import { useId, useState } from "react"
import { cn } from "@/lib/utils"
import {
  CONTRACT_LABEL,
  MODALITY_LABEL,
  SCHEDULE_LABEL,
  fmtSalary,
  type OfferDraft,
} from "./model"
import { Field, INPUT, Segmented, TEXTAREA } from "./ui"

export interface RegionOption {
  slug: string
  name: string
}

const DESCRIPTION_TEMPLATE = `Qué harás
-
-

Qué buscamos
-
-

Qué ofrecemos
- Contrato y jornada:
- Beneficios: `

function MoneyInput({
  id,
  value,
  onChange,
  placeholder,
  label,
}: {
  id: string
  value: number | null
  onChange: (v: number | null) => void
  placeholder: string
  label: string
}) {
  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground">
        $
      </span>
      <input
        id={id}
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        value={value ? value.toLocaleString("es-CL") : ""}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 9)
          onChange(digits ? Number(digits) : null)
        }}
        placeholder={placeholder}
        className={cn(INPUT, "pl-7 tabular-nums")}
      />
    </div>
  )
}

function ChipsInput({
  id,
  values,
  onChange,
  placeholder,
  max = 12,
}: {
  id: string
  values: string[]
  onChange: (v: string[]) => void
  placeholder: string
  max?: number
}) {
  const [text, setText] = useState("")
  function add(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.trim().slice(0, 60))
      .filter(Boolean)
    if (parts.length === 0) return
    const next = [...values]
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase()) && next.length < max) next.push(p)
    onChange(next)
    setText("")
  }
  return (
    <div className={cn(INPUT, "flex h-auto min-h-11 flex-wrap items-center gap-1.5 px-2 py-1.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--app-ink)]")}>
      {values.map((v) => (
        <span key={v} className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white pr-1 pl-2.5 text-[13px] text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]">
          {v}
          <button
            type="button"
            onClick={() => onChange(values.filter((x) => x !== v))}
            aria-label={`Quitar ${v}`}
            className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-foreground"
          >
            <XIcon className="size-3" aria-hidden="true" />
          </button>
        </span>
      ))}
      {values.length < max && (
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              add(text)
            } else if (e.key === "Backspace" && !text && values.length) {
              onChange(values.slice(0, -1))
            }
          }}
          onBlur={() => add(text)}
          placeholder={values.length ? "Agregar otra" : placeholder}
          className="min-h-8 min-w-[8rem] flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-muted-foreground/70"
        />
      )}
    </div>
  )
}

export function OfferFields({
  draft,
  onChange,
  regions,
  variant = "full",
}: {
  draft: OfferDraft
  onChange: (patch: Partial<OfferDraft>) => void
  regions: RegionOption[]
  /** "legacy": avisos antiguos (sin empresa registrada) solo editan lo básico. */
  variant?: "full" | "legacy"
}) {
  const id = useId()
  const f = (name: string) => `${id}-${name}`
  const full = variant === "full"

  return (
    <div className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">El cargo</legend>
        <Field label="Título del aviso" htmlFor={f("title")} hint="Usa el nombre con que la gente busca el cargo: “Analista contable”, no “Crack de números”.">
          <input
            id={f("title")}
            required
            maxLength={140}
            value={draft.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Ej.: Analista de logística"
            className={INPUT}
          />
        </Field>
        <Field
          label="Descripción"
          htmlFor={f("description")}
          hint={
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>Funciones, requisitos y lo que ofreces. Sin datos de contacto: las postulaciones llegan a tu panel.</span>
              <span className={cn("tabular-nums", draft.description.length < 300 ? "text-muted-foreground" : "text-[#0b7a57]")}>
                {draft.description.length} / 300+
              </span>
            </span>
          }
        >
          <div className="relative">
            <textarea
              id={f("description")}
              required
              rows={9}
              maxLength={8000}
              value={draft.description}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder="Cuenta qué hará la persona en su día a día, qué necesitas que sepa y qué ofrece tu empresa."
              className={cn(TEXTAREA, "min-h-52")}
            />
            {!draft.description.trim() && (
              <button
                type="button"
                onClick={() => onChange({ description: DESCRIPTION_TEMPLATE })}
                className="absolute right-3 bottom-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] hover:bg-[#f6f7f9]"
              >
                <PlusIcon className="size-3.5" aria-hidden="true" />
                Usar estructura sugerida
              </button>
            )}
          </div>
        </Field>
        {full && (
          <Field label="Habilidades clave" htmlFor={f("skills")} optional hint="Escribe y presiona Enter. Las usamos para mostrarte personas que calzan.">
            <ChipsInput id={f("skills")} values={draft.skills} onChange={(skills) => onChange({ skills })} placeholder="Excel, atención a clientes…" />
          </Field>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Dónde y cómo</legend>
        <Field label="Modalidad">
          <Segmented
            label="Modalidad"
            value={draft.modality}
            onChange={(modality) => onChange({ modality })}
            options={[
              { value: "presencial", label: "Presencial" },
              { value: "hibrido", label: "Híbrido" },
              { value: "remoto", label: "Remoto" },
            ]}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {full && (
            <Field label="Región" htmlFor={f("region")} optional={draft.modality === "remoto"}>
              <select id={f("region")} value={draft.regionSlug} onChange={(e) => onChange({ regionSlug: e.target.value })} className={INPUT}>
                <option value="">{draft.modality === "remoto" ? "Todo Chile" : "Elige una región"}</option>
                {regions.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Comuna" htmlFor={f("comuna")} optional={draft.modality === "remoto"}>
            <input
              id={f("comuna")}
              maxLength={90}
              value={draft.comuna}
              onChange={(e) => onChange({ comuna: e.target.value })}
              placeholder="Ej.: Providencia"
              className={INPUT}
            />
          </Field>
          <Field label="Jornada" htmlFor={f("schedule")}>
            <select
              id={f("schedule")}
              value={draft.schedule}
              onChange={(e) => onChange({ schedule: e.target.value as OfferDraft["schedule"] })}
              className={INPUT}
            >
              {Object.entries(SCHEDULE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Contrato" htmlFor={f("contract")}>
            <select
              id={f("contract")}
              value={draft.contract}
              onChange={(e) => onChange({ contract: e.target.value as OfferDraft["contract"] })}
              className={INPUT}
            >
              {Object.entries(CONTRACT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Sueldo mensual</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Desde" htmlFor={f("smin")} optional>
            <MoneyInput id={f("smin")} label="Sueldo desde" value={draft.salaryMin} onChange={(salaryMin) => onChange({ salaryMin })} placeholder="900.000" />
          </Field>
          <Field label="Hasta" htmlFor={f("smax")} optional>
            <MoneyInput id={f("smax")} label="Sueldo hasta" value={draft.salaryMax} onChange={(salaryMax) => onChange({ salaryMax })} placeholder="1.200.000" />
          </Field>
        </div>
        {full && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Tipo de sueldo"
              value={draft.salaryBasis}
              onChange={(salaryBasis) => onChange({ salaryBasis })}
              options={[
                { value: "liquido", label: "Líquido" },
                { value: "bruto", label: "Bruto" },
              ]}
            />
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-foreground">
              <input
                type="checkbox"
                checked={draft.showSalary}
                onChange={(e) => onChange({ showSalary: e.target.checked })}
                className="size-4 accent-[var(--app-ink)]"
              />
              Mostrar el sueldo en el aviso
            </label>
          </div>
        )}
        {draft.salaryMin !== null && draft.salaryMax !== null && draft.salaryMin > draft.salaryMax && (
          <p role="alert" className="text-xs font-medium text-[#b4233a]">
            El sueldo “desde” no puede ser mayor que el “hasta”.
          </p>
        )}
      </fieldset>

      {full && (
        <fieldset className="space-y-3">
          <legend className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Cómo postulan</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                {
                  value: "internal",
                  title: "En MiApoyo",
                  body: "Postulan en 1 clic con su CV y tú los gestionas en este panel.",
                  badge: "Recomendado",
                },
                { value: "external", title: "En mi sitio", body: "Los enviamos al formulario de tu empresa o tu ATS." },
              ] as const
            ).map((opt) => {
              const active = draft.applyMode === opt.value
              return (
                <label
                  key={opt.value}
                  className={cn(
                    "relative flex cursor-pointer flex-col rounded-2xl p-4 transition-[box-shadow,background-color]",
                    active ? "bg-white shadow-[inset_0_0_0_2px_var(--app-ink)]" : "bg-[#f4f5f7] hover:bg-[#eef0f3]",
                  )}
                >
                  <input
                    type="radio"
                    name={f("apply")}
                    value={opt.value}
                    checked={active}
                    onChange={() => onChange({ applyMode: opt.value })}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-2 text-sm font-medium text-foreground">
                    {opt.title}
                    {"badge" in opt && (
                      <span className="rounded-full bg-[var(--app-mint-soft)] px-2 py-0.5 text-[11px] font-medium text-[#0b7a57]">{opt.badge}</span>
                    )}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-muted-foreground">{opt.body}</span>
                </label>
              )
            })}
          </div>
          {draft.applyMode === "external" && (
            <Field label="Enlace para postular" htmlFor={f("url")} hint="Debe empezar con https:// y ser de tu empresa o tu ATS.">
              <input
                id={f("url")}
                type="url"
                inputMode="url"
                value={draft.applyUrl}
                onChange={(e) => onChange({ applyUrl: e.target.value })}
                placeholder="https://tuempresa.cl/trabaja-con-nosotros/analista"
                className={INPUT}
              />
            </Field>
          )}
        </fieldset>
      )}
    </div>
  )
}

/* ---------- Calidad del aviso ---------- */

export function offerChecks(d: OfferDraft) {
  const title = d.title.trim()
  const shouting = title.length > 6 && title === title.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(title)
  return [
    { key: "title", label: "Título claro", hint: "Al menos 6 letras y sin MAYÚSCULAS sostenidas.", ok: title.length >= 6 && !shouting },
    {
      key: "place",
      label: "Ubicación",
      hint: "Región o comuna, salvo que sea remoto.",
      ok: d.modality === "remoto" || Boolean(d.comuna.trim() || d.regionSlug),
    },
    {
      key: "salary",
      label: "Sueldo visible",
      hint: "Quienes postulan filtran por sueldo: mostrarlo te deja en más búsquedas.",
      ok: Boolean((d.salaryMin || d.salaryMax) && d.showSalary),
    },
    { key: "desc", label: "Descripción completa", hint: "300 caracteres o más, con funciones y requisitos.", ok: d.description.trim().length >= 300 },
    { key: "skills", label: "3 habilidades o más", hint: "Mejoran el calce con los perfiles.", ok: d.skills.length >= 3 },
    {
      key: "apply",
      label: "Forma de postular",
      hint: "En MiApoyo, o un enlace https de tu empresa.",
      ok: d.applyMode === "internal" || /^https:\/\/[^\s]+\.[^\s]+/.test(d.applyUrl.trim()),
    },
  ]
}

export function QualityCard({ draft }: { draft: OfferDraft }) {
  const checks = offerChecks(draft)
  const done = checks.filter((c) => c.ok).length
  const pct = Math.round((done / checks.length) * 100)
  const r = 22
  const c = 2 * Math.PI * r
  const label = pct >= 100 ? "Excelente" : pct >= 67 ? "Bien" : pct >= 34 ? "Mejorable" : "Recién empieza"
  return (
    <section aria-labelledby="calidad-titulo" className="app-card p-5">
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 56 56" className="size-14 shrink-0 -rotate-90" aria-hidden="true">
          <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(0 0 0 / 0.07)" strokeWidth="6" />
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke={pct >= 67 ? "var(--app-mint)" : "var(--app-orange)"}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct / 100)}
            className="transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <div>
          <h2 id="calidad-titulo" className="text-sm font-medium text-foreground">
            Calidad del aviso: {label}
          </h2>
          <p className="text-xs text-muted-foreground">
            {done} de {checks.length} puntos listos
          </p>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {checks.map((check) => (
          <li key={check.key} className="flex gap-2.5">
            {check.ok ? (
              <CircleCheckIcon className="mt-0.5 size-4 shrink-0 text-[var(--app-mint)]" aria-hidden="true" />
            ) : (
              <CircleDashedIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
            )}
            <span className="min-w-0">
              <span className={cn("block text-[13px]", check.ok ? "text-foreground" : "text-foreground/80")}>
                {check.label}
                <span className="sr-only">{check.ok ? ": listo" : ": pendiente"}</span>
              </span>
              {!check.ok && <span className="block text-xs leading-relaxed text-muted-foreground">{check.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Así verán el aviso quienes buscan trabajo. */
export function JobPreview({
  draft,
  companyName,
  regions,
  verified,
}: {
  draft: OfferDraft
  companyName: string
  regions: RegionOption[]
  verified: boolean
}) {
  const region = regions.find((r) => r.slug === draft.regionSlug)?.name
  const place = draft.modality === "remoto" ? "Remoto" : [draft.comuna.trim(), region].filter(Boolean).join(", ") || "Ubicación por definir"
  const salary = draft.showSalary ? fmtSalary({ min: draft.salaryMin ?? undefined, max: draft.salaryMax ?? undefined, basis: draft.salaryBasis }) : null
  const desc = draft.description.trim()
  return (
    <section aria-label="Vista previa del aviso" className="app-card overflow-hidden">
      <p className="flex items-center gap-2 border-b border-black/[0.06] px-5 py-3 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full bg-[var(--app-mint)]" aria-hidden="true" />
        Vista previa: así lo verán quienes buscan trabajo
      </p>
      <div className="p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#f4f5f7] text-muted-foreground">
            <BuildingIcon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className={cn("text-[1.0625rem] leading-snug font-medium tracking-[-0.01em]", draft.title.trim() ? "text-foreground" : "text-muted-foreground/60")}>
              {draft.title.trim() || "Título del cargo"}
            </p>
            <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
              {companyName}
              {verified && (
                <span className="ml-1.5 inline-flex translate-y-px items-center gap-1 rounded-full bg-[var(--app-sky-soft)] px-1.5 text-[10px] font-medium text-[#0c6aa8]">
                  Empresa verificada
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
          <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[#f4f5f7] px-2.5 text-foreground">
            <MapPinIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            {place}
          </span>
          {draft.modality !== "remoto" && (
            <span className="inline-flex min-h-7 items-center rounded-full bg-[#f4f5f7] px-2.5 text-foreground">{MODALITY_LABEL[draft.modality]}</span>
          )}
          <span className="inline-flex min-h-7 items-center rounded-full bg-[#f4f5f7] px-2.5 text-foreground">{SCHEDULE_LABEL[draft.schedule]}</span>
          <span className="inline-flex min-h-7 items-center rounded-full bg-[#f4f5f7] px-2.5 text-foreground">{CONTRACT_LABEL[draft.contract]}</span>
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-foreground">
          <WalletIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          {salary ?? <span className="font-normal text-muted-foreground">Sueldo no informado</span>}
        </p>
        <p className={cn("mt-3 line-clamp-5 text-[13px] leading-relaxed whitespace-pre-line", desc ? "text-foreground/80" : "text-muted-foreground/60")}>
          {desc || "Aquí aparecerá la descripción del cargo."}
        </p>
        {draft.skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {draft.skills.slice(0, 6).map((s) => (
              <span key={s} className="rounded-full px-2.5 py-1 text-xs text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]">
                {s}
              </span>
            ))}
          </div>
        )}
        <div className="mt-5 flex gap-2">
          <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full bg-[var(--app-ink)] px-4 text-sm font-medium text-white">
            {draft.applyMode === "internal" ? "Postular en 1 clic" : "Postular en el sitio de la empresa"}
          </span>
          <span className="inline-flex min-h-10 items-center rounded-full px-4 text-sm text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]">Guardar</span>
        </div>
      </div>
    </section>
  )
}
