import { FileTextIcon } from "lucide-react"
import { documentLines, isReactiveTemplate, templates, type LineKind, type Resume } from "@/lib/resume/model"
import { cn } from "@/lib/utils"
import { ReactivePreview } from "./reactive-preview"

const styles: Record<LineKind, string> = {
  name: "mb-1 font-bold leading-none tracking-tight",
  role: "font-semibold",
  contact: "mb-2 text-[0.88em] text-neutral-600",
  heading: "mb-1 font-bold leading-tight",
  item: "mt-1.5 font-semibold",
  meta: "text-[0.87em] text-neutral-600",
  text: "whitespace-pre-line",
  bullet: "relative pl-3 before:absolute before:left-0 before:content-['•']",
}

interface ResumePreviewProps {
  resume: Resume
  compact?: boolean
  /**
   * "card": hoja que se adapta al ancho disponible (editor en móvil, guías).
   * "page": hoja de medidas fijas en puntos, pensada para ir dentro de <ScaledPaper>.
   */
  variant?: "card" | "page"
  allPages?: boolean
  /** Texto de una línea que se marca como recién cambiada (sugerencia aplicada). */
  highlight?: string
}

export function ResumePreview({ resume, compact = false, variant = "card", allPages = false, highlight }: ResumePreviewProps) {
  const lines = documentLines(resume)
  const theme = templates[resume.template]
  const page = variant === "page"
  const fallback = (
    <div
      className={cn(
        "w-full bg-white text-neutral-950",
        page
          ? "h-full"
          : cn(
              "mx-auto max-w-[39rem] rounded-sm border shadow-[0_12px_42px_-22px_rgb(0_0_0/0.28)]",
              compact ? "min-h-[13rem]" : "min-h-[24rem] sm:min-h-[35rem]",
            ),
      )}
      lang={resume.language === "es" ? "es-CL" : "en"}
      style={{
        fontFamily: theme.font + ", sans-serif",
        fontSize: theme.size + 1,
        padding: page
          ? theme.margin
          : compact
            ? `clamp(14px, 4vw, ${Math.round(theme.margin * 0.62)}px)`
            : `clamp(18px, 4vw, ${theme.margin}px)`,
      }}
    >
      {lines.length ? lines.map(({ kind, text }, index) => {
        const Tag = kind === "heading" ? "h3" : "p"
        const marked = highlight !== undefined && text === highlight.trim()
        return (
          <Tag
            key={index}
            className={cn(
              "leading-relaxed wrap-anywhere",
              styles[kind],
              kind === "heading" && theme.rule && "border-t border-neutral-300 pt-1.5",
              marked && "cv-changed rounded-[2px]",
            )}
            style={kind === "name" ? { fontSize: page ? theme.name : "clamp(20px, 4vw, " + theme.name + "px)" } : kind === "heading" ? { marginTop: theme.gap } : undefined}
          >
            {text}
          </Tag>
        )
      }) : (
        <div className="mx-auto flex min-h-64 max-w-52 flex-col items-center justify-center gap-3 text-center font-sans text-sm text-neutral-600">
          <FileTextIcon className="size-8 text-neutral-400" aria-hidden="true" />
          Tu currículum aparecerá aquí a medida que agregues información.
        </div>
      )}
    </div>
  )
  if (page && lines.length && isReactiveTemplate(resume.template)) {
    return <ReactivePreview resume={resume} allPages={allPages} fallback={fallback} />
  }
  return fallback
}
