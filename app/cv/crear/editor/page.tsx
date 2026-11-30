import { Suspense } from "react"
import { ResumeBuilder } from "@/components/resume/resume-builder"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Editor de currículum",
  description: "Edita tu currículum, revisa la vista previa y descarga tu archivo.",
  path: "/cv/crear/editor",
  noindex: true,
})

export default function CvEditorPage() {
  return (
    <Suspense fallback={<div role="status" className="container-page py-12 text-sm text-muted-foreground">Cargando el editor…</div>}>
      <ResumeBuilder />
    </Suspense>
  )
}
