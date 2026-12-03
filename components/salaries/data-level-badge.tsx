import { cn } from "@/lib/utils"
import type { SalaryLevel } from "@/lib/data/schema"

const LABELS: Record<SalaryLevel, string> = {
  "grupo-ciuo1": "Dato del grupo",
  "ocupacion-ciuo4": "Dato de la ocupación",
  "cargo-aviso": "Renta publicada en aviso",
  "cargo-publico": "Cargo público",
}

interface DataLevelBadgeProps {
  level: SalaryLevel
  className?: string
  /** Estilo sobre fondo oscuro (por ejemplo, la consola salarial #121210). */
  dark?: boolean
}

export function DataLevelBadge({ level, className, dark = false }: DataLevelBadgeProps) {
  return (
    <span
      data-salary-level={level}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.75rem] font-medium tracking-tight",
        dark
          ? "border-white/20 bg-white/10 text-neutral-100"
          : "border-black/15 bg-neutral-100 text-neutral-900",
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", dark ? "bg-neutral-200" : "bg-neutral-900")}
        aria-hidden="true"
      />
      <span>{LABELS[level]}</span>
    </span>
  )
}
