import { Suspense } from "react"
import { ResumeBuilder } from "@/components/resume/resume-builder"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Editor de currículum",
  description: "Edita tu currículum, guárdalo en tu cuenta y descarga tu archivo en PDF o Word.",
  path: "/app/cv/editor",
  noindex: true,
})

export default function AppCvEditorPage() {
  return (
    <Suspense fallback={<div role="status" className="container-page py-12 text-sm text-muted-foreground">Cargando el editor…</div>}>
      <ResumeBuilder platformMode />
    </Suspense>
  )
}
