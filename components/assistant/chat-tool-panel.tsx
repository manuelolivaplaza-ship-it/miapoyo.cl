"use client"

import {
  ArrowRightIcon, BanknoteIcon, FileSearchIcon, LoaderCircleIcon, MessagesSquareIcon, PenLineIcon, XIcon,
  type LucideIcon,
} from "lucide-react"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { ToolId } from "@/lib/assistant/cards"
import type { OfferSnapshot } from "@/lib/platform/types"
import { cn } from "@/lib/utils"

export const TOOL_META: Record<ToolId, { label: string; detail: string; icon: LucideIcon }> = {
  aviso: {
    label: "Analizar un aviso",
    detail: "Pégalo y te digo cuánto calzas, qué te falta y qué te preguntarán",
    icon: FileSearchIcon,
  },
  sueldo: {
    label: "Evaluar una oferta de sueldo",
    detail: "Compárala con el rango oficial del INE para tu cargo y región",
    icon: BanknoteIcon,
  },
  carta: {
    label: "Carta de presentación",
    detail: "Una carta para un puesto, escrita con tu perfil real",
    icon: PenLineIcon,
  },
  entrevista: {
    label: "Simular entrevista",
    detail: "Una pregunta a la vez, con nota de 1 a 7 al final",
    icon: MessagesSquareIcon,
  },
}

export interface Option {
  slug: string
  name: string
}

export interface ToolPrefill {
  texto?: string
  puesto?: string
  empresa?: string
  cargo?: string
  region?: string
  monto?: number
}

export type InterviewFocus = "mixta" | "conductual" | "tecnica"
export type InterviewLength = 5 | 8

export interface ToolHandlers {
  onAviso: (texto: string, label: string) => void
  onSueldo: (payload: { cargo: string; region: string; monto: number }) => void
  onCarta: (prompt: string, display: string) => void
  onEntrevista: (cargo: string, focus: InterviewFocus, length: InterviewLength) => void
}

const field =
  "w-full rounded-xl border border-black/15 bg-white px-3.5 text-[0.9375rem] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground"
const selectField = "[&_select]:h-11 [&_select]:rounded-xl [&_select]:border-black/15 [&_select]:text-[0.9375rem]"

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[0.8125rem] font-medium text-foreground">{label}</legend>
      <div className="inline-flex rounded-full border border-black/15 p-0.5">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-9 rounded-full px-3.5 text-[0.8125rem] font-medium transition-colors",
              value === o.value ? "bg-foreground text-white" : "text-foreground/70 hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function SubmitButton({ children, disabled, busy }: { children: ReactNode; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-black/[0.08] disabled:text-black/35"
    >
      {busy && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />}
      {children}
      {!busy && <ArrowRightIcon className="size-4" aria-hidden="true" />}
    </button>
  )
}

function offerToText(o: OfferSnapshot) {
  const req = o.requiredSkills?.length ? o.requiredSkills : o.skills
  return [
    o.title,
    o.company && `Empresa: ${o.company}`,
    [o.modality, o.schedule, o.seniority].filter(Boolean).join(" · "),
    o.excerpt,
    req.length ? `Requisitos: ${req.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n")
}

function AvisoForm({
  prefill,
  savedOffers,
  busy,
  onAviso,
}: {
  prefill?: ToolPrefill
  savedOffers: OfferSnapshot[]
  busy: boolean
  onAviso: ToolHandlers["onAviso"]
}) {
  const id = useId()
  const [texto, setTexto] = useState(prefill?.texto ?? "")
  const [label, setLabel] = useState("")
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  const tooShort = texto.trim().length < 80

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (tooShort) return
        const firstLine = texto.trim().split("\n")[0].slice(0, 90)
        onAviso(texto.trim(), label || firstLine)
      }}
      className="space-y-4"
    >
      {savedOffers.length > 0 && (
        <div>
          <p className="mb-1.5 text-[0.8125rem] font-medium text-foreground">Desde tus postulaciones</p>
          <ul className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {savedOffers.slice(0, 8).map((o) => (
              <li key={o.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setTexto(offerToText(o))
                    setLabel(`${o.title}${o.company ? ` · ${o.company}` : ""}`)
                  }}
                  className="max-w-56 truncate rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-black/25"
                >
                  {o.title}
                  {o.company ? ` · ${o.company}` : ""}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <Label htmlFor={`${id}-aviso`} className="text-[0.8125rem]">
            Texto del aviso
          </Label>
          <span className="text-xs text-muted-foreground tabular-nums">{texto.length.toLocaleString("es-CL")} / 8.000</span>
        </div>
        <textarea
          ref={ref}
          id={`${id}-aviso`}
          value={texto}
          maxLength={8000}
          onChange={(e) => {
            setTexto(e.target.value)
            setLabel("")
          }}
          placeholder="Pega el aviso completo: cargo, funciones, requisitos y condiciones."
          className={cn(field, "block min-h-36 resize-y py-3 leading-relaxed sm:min-h-44")}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          Quitamos correos, teléfonos y RUT antes de analizarlo.
        </p>
      </div>
      <SubmitButton disabled={tooShort} busy={busy}>
        Analizar aviso
      </SubmitButton>
    </form>
  )
}

function formatThousands(digits: string) {
  return digits ? Number(digits).toLocaleString("es-CL") : ""
}

function SueldoForm({
  prefill,
  cargos,
  regions,
  defaults,
  busy,
  onSueldo,
}: {
  prefill?: ToolPrefill
  cargos: Option[]
  regions: Option[]
  defaults: { cargo?: string; region?: string }
  busy: boolean
  onSueldo: ToolHandlers["onSueldo"]
}) {
  const id = useId()
  const [cargo, setCargo] = useState(prefill?.cargo ?? defaults.cargo ?? "")
  const [region, setRegion] = useState(prefill?.region ?? defaults.region ?? "nacional")
  const [digits, setDigits] = useState(prefill?.monto ? String(prefill.monto) : "")
  const monto = Number(digits || 0)
  const valid = cargo && monto >= 50_000

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSueldo({ cargo, region, monto })
      }}
      className="space-y-4"
    >
      <div>
        <Label htmlFor={`${id}-monto`} className="mb-1.5 text-[0.8125rem]">
          Sueldo ofrecido
        </Label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
            $
          </span>
          <input
            id={`${id}-monto`}
            inputMode="numeric"
            autoComplete="off"
            value={formatThousands(digits)}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 8))}
            placeholder="1.200.000"
            className={cn(field, "h-14 pl-8 text-xl font-semibold tabular-nums")}
            autoFocus
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">Líquido mensual: lo que llega a tu cuenta después de descuentos.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${id}-cargo`} className="mb-1.5 text-[0.8125rem]">
            Cargo
          </Label>
          <NativeSelect id={`${id}-cargo`} value={cargo} onChange={(e) => setCargo(e.target.value)} className={cn("w-full", selectField)}>
            <NativeSelectOption value="" disabled>
              Elige un cargo
            </NativeSelectOption>
            {cargos.map((c) => (
              <NativeSelectOption key={c.slug} value={c.slug}>
                {c.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor={`${id}-region`} className="mb-1.5 text-[0.8125rem]">
            Región
          </Label>
          <NativeSelect id={`${id}-region`} value={region} onChange={(e) => setRegion(e.target.value)} className={cn("w-full", selectField)}>
            <NativeSelectOption value="nacional">Todo Chile</NativeSelectOption>
            {regions.map((r) => (
              <NativeSelectOption key={r.slug} value={r.slug}>
                {r.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      <SubmitButton disabled={!valid} busy={busy}>
        Comparar con el INE
      </SubmitButton>
    </form>
  )
}

function CartaForm({ prefill, busy, onCarta }: { prefill?: ToolPrefill; busy: boolean; onCarta: ToolHandlers["onCarta"] }) {
  const id = useId()
  const [puesto, setPuesto] = useState(prefill?.puesto ?? "")
  const [empresa, setEmpresa] = useState(prefill?.empresa ?? "")
  const [destacar, setDestacar] = useState("")
  const [tono, setTono] = useState<"formal" | "cercano">("formal")
  const [largo, setLargo] = useState<"breve" | "completa">("breve")
  const valid = puesto.trim().length >= 3

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        const p = puesto.trim()
        const emp = empresa.trim()
        const prompt = [
          `Escribe una carta de presentación ${tono === "formal" ? "formal" : "cercana pero profesional"} y ${largo === "breve" ? "breve (unas 150 palabras)" : "completa (unas 280 palabras)"} para postular al cargo de ${p}${emp ? ` en ${emp}` : ""}.`,
          "Usa mi perfil e historial laboral. Estructura: saludo, por qué me interesa el puesto, dos logros concretos de mi experiencia y un cierre con mi disponibilidad.",
          destacar.trim() ? `Quiero destacar: ${destacar.trim()}.` : "",
          "No inventes empleos, cifras ni estudios que no estén en mi perfil: si falta un dato, deja un espacio entre corchetes para completarlo.",
        ]
          .filter(Boolean)
          .join(" ")
          .slice(0, 990)
        onCarta(prompt, `Carta de presentación · ${p}${emp ? ` · ${emp}` : ""}`.slice(0, 190))
      }}
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${id}-puesto`} className="mb-1.5 text-[0.8125rem]">
            Puesto
          </Label>
          <input
            id={`${id}-puesto`}
            value={puesto}
            maxLength={120}
            onChange={(e) => setPuesto(e.target.value)}
            placeholder="Analista de datos"
            className={cn(field, "h-11")}
            autoFocus
          />
        </div>
        <div>
          <Label htmlFor={`${id}-empresa`} className="mb-1.5 text-[0.8125rem]">
            Empresa <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <input
            id={`${id}-empresa`}
            value={empresa}
            maxLength={120}
            onChange={(e) => setEmpresa(e.target.value)}
            placeholder="Nombre de la empresa"
            className={cn(field, "h-11")}
          />
        </div>
      </div>
      <div>
        <Label htmlFor={`${id}-destacar`} className="mb-1.5 text-[0.8125rem]">
          Qué quieres destacar <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <textarea
          id={`${id}-destacar`}
          value={destacar}
          maxLength={300}
          onChange={(e) => setDestacar(e.target.value)}
          placeholder="Por ejemplo: mi experiencia con clientes o que me cambié de rubro"
          className={cn(field, "block min-h-20 resize-y py-2.5 leading-relaxed")}
        />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Segmented
          label="Tono"
          value={tono}
          onChange={setTono}
          options={[
            { value: "formal", label: "Formal" },
            { value: "cercano", label: "Cercano" },
          ]}
        />
        <Segmented
          label="Largo"
          value={largo}
          onChange={setLargo}
          options={[
            { value: "breve", label: "Breve" },
            { value: "completa", label: "Completa" },
          ]}
        />
      </div>
      <SubmitButton disabled={!valid} busy={busy}>
        Escribir carta
      </SubmitButton>
    </form>
  )
}

function EntrevistaForm({
  cargos,
  defaults,
  context,
  busy,
  onEntrevista,
}: {
  cargos: Option[]
  defaults: { cargo?: string }
  context?: string
  busy: boolean
  onEntrevista: ToolHandlers["onEntrevista"]
}) {
  const id = useId()
  const [cargo, setCargo] = useState(defaults.cargo ?? "")
  const [focus, setFocus] = useState<InterviewFocus>("mixta")
  const [length, setLength] = useState<InterviewLength>(5)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (cargo) onEntrevista(cargo, focus, length)
      }}
      className="space-y-4"
    >
      {context && (
        <p className="rounded-xl bg-[#f4f4f3] px-3.5 py-2.5 text-[0.8125rem] text-foreground">
          Con las preguntas del aviso: <span className="font-semibold">{context}</span>
        </p>
      )}
      <div>
        <Label htmlFor={`${id}-cargo`} className="mb-1.5 text-[0.8125rem]">
          Cargo
        </Label>
        <NativeSelect id={`${id}-cargo`} value={cargo} onChange={(e) => setCargo(e.target.value)} className={cn("w-full", selectField)}>
          <NativeSelectOption value="" disabled>
            Elige un cargo
          </NativeSelectOption>
          {cargos.map((c) => (
            <NativeSelectOption key={c.slug} value={c.slug}>
              {c.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Segmented
          label="Tipo de preguntas"
          value={focus}
          onChange={setFocus}
          options={[
            { value: "mixta", label: "Mixtas" },
            { value: "conductual", label: "Conductuales" },
            { value: "tecnica", label: "Técnicas" },
          ]}
        />
        <Segmented
          label="Largo"
          value={length}
          onChange={setLength}
          options={[
            { value: 5, label: "5 preguntas" },
            { value: 8, label: "8 preguntas" },
          ]}
        />
      </div>
      <SubmitButton disabled={!cargo} busy={busy}>
        Empezar entrevista
      </SubmitButton>
    </form>
  )
}

/** Formulario de una herramienta dentro de la conversación, con su encabezado y botón para cerrar. */
export function ToolPanel({
  tool,
  prefill,
  cargos,
  regions,
  defaults,
  savedOffers,
  interviewContext,
  busy,
  onClose,
  handlers,
}: {
  tool: ToolId
  prefill?: ToolPrefill
  cargos: Option[]
  regions: Option[]
  defaults: { cargo?: string; region?: string }
  savedOffers: OfferSnapshot[]
  interviewContext?: string
  busy: boolean
  onClose: () => void
  handlers: ToolHandlers
}) {
  const meta = TOOL_META[tool]
  const Icon = meta.icon
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="tool-enter rounded-[1.5rem] border border-black/[0.08] bg-white p-4 shadow-[0_18px_40px_-28px_rgb(0_0_0/0.35)] sm:p-5"
    >
      <div className="mb-4 flex items-start gap-3">
        <span className="tile size-10">
          <Icon className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold tracking-tight text-foreground">
            {meta.label}
          </h2>
          <p className="text-[0.8125rem] leading-snug text-muted-foreground">{meta.detail}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar herramienta"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      {tool === "aviso" && <AvisoForm prefill={prefill} savedOffers={savedOffers} busy={busy} onAviso={handlers.onAviso} />}
      {tool === "sueldo" && (
        <SueldoForm prefill={prefill} cargos={cargos} regions={regions} defaults={defaults} busy={busy} onSueldo={handlers.onSueldo} />
      )}
      {tool === "carta" && <CartaForm prefill={prefill} busy={busy} onCarta={handlers.onCarta} />}
      {tool === "entrevista" && (
        <EntrevistaForm
          cargos={cargos}
          defaults={{ cargo: prefill?.cargo ?? defaults.cargo }}
          context={interviewContext}
          busy={busy}
          onEntrevista={handlers.onEntrevista}
        />
      )}
    </section>
  )
}
