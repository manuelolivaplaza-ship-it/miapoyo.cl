import { formatCLP } from "@/lib/format"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import type { RadarMatch } from "@/lib/jobs/radar"
import { cn } from "@/lib/utils"

const amount = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 })

/**
 * Sueldo de un aviso listo para mostrar. Los pesos van tal cual; las monedas extranjeras se
 * muestran en su moneda (no hay tipo de cambio oficial cargado, así que no se convierten) y,
 * si vienen por año, se agrega el equivalente mensual en esa misma moneda.
 */
export function offerPay(match: Pick<RadarMatch, "offer" | "ineSalary">) {
  const { offer, ineSalary } = match
  const salary = offer.salary
  const ineRef = ineSalary ? `Ref. INE Chile ${formatCLP(ineSalary.p50)} líquido/mes` : null

  if (!salary) {
    return { primary: "Sueldo no informado", secondary: ineRef, foreign: false }
  }
  if (salary.currency === "CLP") {
    return { primary: salaryLabel(salary), secondary: null, foreign: false }
  }
  const monthly =
    salary.period === "ano"
      ? `≈ ${salary.currency} ${amount.format(Math.round((salary.min ?? salary.max ?? 0) / 12))}${
          salary.min && salary.max && salary.min !== salary.max
            ? ` a ${amount.format(Math.round(salary.max / 12))}`
            : ""
        } al mes`
      : null
  return {
    primary: salaryLabel(salary),
    secondary: [monthly, `pago en ${salary.currency === "USD" ? "dólares" : salary.currency}`].filter(Boolean).join(" · "),
    foreign: true,
  }
}

/** «Coincide en cargo y región · Excel, SQL»: por qué el radar puso este aviso arriba. */
export function matchReason(match: Pick<RadarMatch, "calza" | "presentSkills">) {
  const reasons = match.calza
    .map((c) => c.replace(/^Calza en /, "").replace(/\.$/, ""))
    .filter((c) => !match.presentSkills.some((s) => c.includes(s)))
  const head = reasons.length > 0 ? `Coincide en ${reasons[0].charAt(0).toLowerCase()}${reasons[0].slice(1)}` : null
  const skills = match.presentSkills.slice(0, 3).join(", ")
  return [head, skills ? (head ? skills : `Usa ${skills}`) : null].filter(Boolean).join(" · ") || "Coincidencia parcial con tu búsqueda"
}

/** Porcentaje de calce: tinta sólida desde 70 %, contorno bajo eso. */
export function MatchScore({ score, className }: { score: number; className?: string }) {
  const strong = score >= 70
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-12 items-center justify-center rounded-md px-2 text-xs font-semibold tabular-nums",
        strong ? "bg-foreground text-background" : "border border-black/[0.1] bg-background text-foreground",
        className,
      )}
      title={strong ? "Calce alto con tu búsqueda" : "Calce parcial con tu búsqueda"}
    >
      {score}%
    </span>
  )
}

/** Monograma de la empresa. Tres tonos neutros asignados por nombre para distinguir avisos vecinos sin sumar color. */
export function CompanyMark({ name, size = "md", className }: { name?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const clean = name?.trim() || "Empresa"
  const initial = clean[0].toUpperCase()
  let hash = 0
  for (const ch of clean) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const tones = [
    "bg-[#F1F1EE] text-foreground border-black/[0.08]",
    "bg-[#E6E6E1] text-foreground border-black/[0.08]",
    "bg-foreground text-background border-foreground",
  ]
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center border font-semibold",
        size === "sm" && "size-9 rounded-lg text-sm",
        size === "md" && "size-11 rounded-xl text-base",
        size === "lg" && "size-14 rounded-2xl text-xl",
        tones[hash % tones.length],
        className,
      )}
    >
      {initial}
    </span>
  )
}

/** Anillo de calce: el arco cubre el porcentaje; el número va al centro. */
export function MatchRing({ score, size = 44, className }: { score: number; size?: number; className?: string }) {
  const stroke = size >= 56 ? 5 : 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const strong = score >= 70
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${score}% de calce${strong ? ", alto" : ""}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-black/[0.08]" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, Math.max(0, score)) / 100)}
          className={strong ? "text-brand-bright" : "text-black/35"}
        />
      </svg>
      <span
        className={cn(
          "absolute font-semibold tabular-nums text-foreground",
          size >= 56 ? "text-base" : "text-[0.6875rem]",
        )}
        aria-hidden="true"
      >
        {score}
        <span className="text-[0.6em] font-medium">%</span>
      </span>
    </span>
  )
}

/**
 * Sueldo del aviso frente a la mitad central del INE (percentiles 25 a 75). Solo dibuja el marcador del aviso
 * cuando viene en pesos al mes; si no, muestra la referencia sola.
 */
export function SalaryCompare({ match }: { match: Pick<RadarMatch, "offer" | "ineSalary"> }) {
  const { offer, ineSalary } = match
  if (!ineSalary) return null
  const s = offer.salary
  const offerMonthly =
    s && s.currency === "CLP" && s.period === "mes" ? Math.round(((s.min ?? s.max ?? 0) + (s.max ?? s.min ?? 0)) / 2) : null
  const p25 = ineSalary.p25 ?? Math.round(ineSalary.p50 * 0.7)
  const p75 = ineSalary.p75 ?? Math.round(ineSalary.p50 * 1.4)
  const lo = Math.min(p25, offerMonthly ?? p25) * 0.8
  const hi = Math.max(p75, offerMonthly ?? p75) * 1.12
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  const delta = offerMonthly ? Math.round(((offerMonthly - ineSalary.p50) / ineSalary.p50) * 100) : null

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div>
          <p className="text-xs text-muted-foreground">Mediana líquida INE · {ineSalary.scopeLabel}</p>
          <p className="mt-0.5 text-[1.375rem] font-semibold tracking-tight tabular-nums">{formatCLP(ineSalary.p50)}</p>
        </div>
        {delta !== null && (
          <p className="text-xs font-medium text-foreground tabular-nums">
            Este aviso paga {delta === 0 ? "lo mismo que" : `${Math.abs(delta)} % ${delta > 0 ? "más" : "menos"} que`} la mediana
          </p>
        )}
      </div>
      <div className="relative mt-4 h-2 rounded-full bg-black/[0.06]" aria-hidden="true">
        <div className="absolute inset-y-0 rounded-full bg-black/20" style={{ left: pos(p25), right: `calc(100% - ${pos(p75)})` }} />
        <div className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-black/45" style={{ left: pos(ineSalary.p50) }} />
        {offerMonthly && (
          <div className="absolute -top-1.5 size-5 -translate-x-1/2 rounded-full border-[3px] border-background bg-brand shadow-[0_0_0_1px_rgb(0_0_0/0.2)]" style={{ left: pos(offerMonthly) }} />
        )}
      </div>
      <div className="mt-2 flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
        <span>25 %: {formatCLP(p25)}</span>
        {offerMonthly && <span className="font-medium text-foreground">● Aviso: {formatCLP(offerMonthly)}</span>}
        <span>75 %: {formatCLP(p75)}</span>
      </div>
      <p className="mt-2 text-[0.6875rem] text-muted-foreground">
        Grupo «{ineSalary.groupName}» ·{" "}
        {ineSalary.sourceKind === "ine_esi" ? "INE, Encuesta Suplementaria de Ingresos" : "Encuesta Casen"} {ineSalary.year}.
      </p>
    </div>
  )
}

/** Marca compacta del aviso: internacional o nivel pedido, solo cuando el dato existe. */
export function OfferFlags({ match }: { match: Pick<RadarMatch, "offer"> }) {
  const { offer } = match
  const flags: string[] = []
  if (offer.isInternationalRemote) flags.push("Remoto internacional")
  if (offer.seniority === "avanzada") flags.push("Nivel senior")
  if (offer.noExperience || offer.firstJob) flags.push("Sin experiencia")
  if (flags.length === 0) return null
  return (
    <>
      {flags.map((f) => (
        <span key={f} className="rounded border border-black/[0.08] px-1.5 py-0.5 text-[0.6875rem] font-medium text-foreground">
          {f}
        </span>
      ))}
    </>
  )
}
