import { redirect } from "next/navigation"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Editor de currículum",
  description: "Accede al editor de currículum en tu cuenta de MiApoyo.",
  path: "/cv/crear/editor",
  noindex: true,
})

export default function LegacyCvEditorRedirect() {
  redirect("/app/cv/editor")
}
