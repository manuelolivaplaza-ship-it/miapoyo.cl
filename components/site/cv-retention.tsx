"use client"

import { useEffect } from "react"
import { readCvRecords } from "@/lib/resume/retention"

export function CvRetention() {
  useEffect(() => {
    const sweep = () => { readCvRecords() }
    sweep()
    const interval = window.setInterval(sweep, 30 * 60_000)
    window.addEventListener("focus", sweep)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", sweep)
    }
  }, [])
  return null
}
