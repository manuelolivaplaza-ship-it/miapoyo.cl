import { cn } from "@/lib/utils"

export function DataBar({ value, max, signed = false, reference, highlighted, className }: {
  value: number | null
  max: number
  signed?: boolean
  reference?: number | null
  highlighted?: boolean
  className?: string
}) {
  const scale = signed ? 50 : 100
  const width = value === null ? 0 : Math.min(scale, Math.abs(value) / max * scale)
  const left = signed ? (value !== null && value < 0 ? 50 - width : 50) : 0

  return (
    <span aria-hidden="true" className={cn("relative block h-5 min-w-0 rounded-sm bg-muted", className)}>
      {signed && <span className="absolute inset-y-0 left-1/2 z-10 w-px bg-muted-foreground/70" />}
      {value !== null && (
        <span
          className={cn(
            "absolute inset-y-[20%] rounded-[0.2rem] bg-foreground/60",
            signed && value < 0 && "bg-foreground/35",
            highlighted && "bg-foreground",
            value === 0 && "min-w-px",
          )}
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      )}
      {reference !== null && reference !== undefined && (
        <span className="absolute inset-y-0 z-10 border-l border-dashed border-foreground" style={{ left: `${Math.min(100, reference / max * 100)}%` }} />
      )}
    </span>
  )
}
