"use client"

import { useSelectedLayoutSegment } from "next/navigation"
import type { ReactNode } from "react"

export function SiteChrome({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment()
  return segment === "app" || segment === "asistente" || segment === "registro" || segment === "ingresar" ? null : children
}
