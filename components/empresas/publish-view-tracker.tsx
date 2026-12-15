"use client"

import { useEffect } from "react"
import { track } from "@/lib/analytics"

export function PublishViewTracker() {
  useEffect(() => {
    track("employer_publish_view", { section: "empresas-publicar" })
  }, [])

  return null
}
