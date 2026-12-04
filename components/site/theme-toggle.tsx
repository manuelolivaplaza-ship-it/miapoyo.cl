"use client"

import { MoonIcon, SunIcon } from "lucide-react"

const THEME_STORAGE_KEY = "miapoyo:theme"

export function ThemeToggle() {
  function handleToggle() {
    const root = document.documentElement
    const nextIsDark = !root.classList.contains("dark")
    root.classList.toggle("dark", nextIsDark)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextIsDark ? "dark" : "light")
    } catch {
      // Silencio si el almacenamiento local está bloqueado.
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Cambiar entre modo claro y oscuro"
      title="Cambiar tema"
      className="glass pointer-events-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-foreground/10"
    >
      <MoonIcon className="size-4 dark:hidden" aria-hidden="true" />
      <SunIcon className="hidden size-4 dark:block" aria-hidden="true" />
    </button>
  )
}
