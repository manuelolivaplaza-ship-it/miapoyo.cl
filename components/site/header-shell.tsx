"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

// Comportamiento del header fijo:
// - sin banda de fondo en escritorio: cada elemento flota en su píldora de vidrio;
// - se esconde al bajar y reaparece al subir (como la referencia);
// - sobre una sección marcada con data-header-tone="dark" usa los tokens oscuros
//   (clase `dark`), así el logo, los enlaces y el vidrio se leen sobre el video.
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false)
  const [onDark, setOnDark] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const lastY = useRef(0)

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      const y = window.scrollY
      setScrolled(y > 8)
      const delta = y - lastY.current
      if (Math.abs(delta) > 6) {
        setHidden(delta > 0 && y > 160)
        lastY.current = y
      }
      const probe = 36
      const dark = [...document.querySelectorAll<HTMLElement>('[data-header-tone="dark"]')].some((el) => {
        const r = el.getBoundingClientRect()
        return r.top <= probe && r.bottom >= probe
      })
      setOnDark(dark)
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <header
      data-site-chrome
      onFocusCapture={() => setHidden(false)}
      className={cn(
        // pointer-events-none: entre píldoras, los clics llegan al contenido de abajo.
        "pointer-events-none fixed inset-x-0 top-0 z-50 text-foreground transition-transform duration-300 ease-out",
        hidden && "-translate-y-full",
        onDark && "dark",
        // En teléfonos, al bajar aparece una banda sólida: el contenido no se cruza con el logo.
        scrolled && "max-md:border-b max-md:border-foreground/10 max-md:bg-background/90 max-md:backdrop-blur-md",
      )}
    >
      {children}
    </header>
  )
}
