import { FileTextIcon } from "lucide-react"
import { documentLines, templates, type LineKind, type Resume } from "@/lib/resume/model"
import { cn } from "@/lib/utils"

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

export function ResumePreview({ resume, compact = false }: { resume: Resume; compact?: boolean }) {
  const lines = documentLines(resume)
  const theme = templates[resume.template]
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[39rem] rounded-sm border bg-white text-neutral-950 shadow-[0_12px_42px_-22px_rgb(0_0_0/0.28)]",
        compact ? "min-h-[13rem]" : "min-h-[24rem] sm:min-h-[35rem]",
      )}
      lang={resume.language === "es" ? "es-CL" : "en"}
      style={{
        fontFamily: theme.font + ", sans-serif",
        fontSize: theme.size + 1,
        padding: compact ? `clamp(14px, 4vw, ${Math.round(theme.margin * 0.62)}px)` : `clamp(18px, 4vw, ${theme.margin}px)`,
      }}
    >
      {lines.length ? lines.map(({ kind, text }, index) => {
        const Tag = kind === "heading" ? "h3" : "p"
        return (
          <Tag
            key={index}
            className={cn("leading-relaxed wrap-anywhere", styles[kind], kind === "heading" && theme.rule && "border-t border-neutral-300 pt-1.5")}
            style={kind === "name" ? { fontSize: "clamp(20px, 4vw, " + theme.name + "px)" } : kind === "heading" ? { marginTop: theme.gap } : undefined}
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
}
