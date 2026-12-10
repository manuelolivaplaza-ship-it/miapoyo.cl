import { Suspense } from "react"
import "./editor.css"
import { EditorLoading } from "@/components/resume/editor-loading"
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
    <Suspense
      fallback={
        <div className="flex h-svh flex-col overflow-hidden">
          <EditorLoading withBar />
        </div>
      }
    >
      <ResumeBuilder platformMode />
    </Suspense>
  )
}
