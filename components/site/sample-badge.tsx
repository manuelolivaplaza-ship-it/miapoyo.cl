import { cn } from "@/lib/utils"

// Marca honesta para todo dato inventado. Borde punteado = «esto todavía no es real».
export function SampleBadge({ className, label = "Datos de ejemplo" }: { className?: string; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-md border border-dashed border-foreground/40 px-2 text-xs font-medium text-muted-foreground",
        className,
      )}
    >
      {label}
    </span>
  )
}

export function SampleNotice({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed border-foreground/30 px-4 py-3 text-sm text-muted-foreground",
        className,
      )}
    >
      <SampleBadge />
      <span>
        {children ?? "Las cifras de esta página son de ejemplo para mostrar cómo se verá. Los datos reales se conectan en la próxima etapa."}
      </span>
    </p>
  )
}
