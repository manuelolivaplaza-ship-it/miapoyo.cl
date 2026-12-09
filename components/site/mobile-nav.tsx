"use client"

import { MenuIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"

// El panel (Radix Dialog) se descarga recién en el primer toque: así no pesa en
// la carga inicial de cada página.
const MobileNavSheet = dynamic(() => import("./mobile-nav-sheet"), { ssr: false })

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon"
        className="glass pointer-events-auto size-11 rounded-full hover:bg-transparent md:size-10 lg:hidden"
        aria-label="Abrir menú"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setMounted(true)
          setOpen(true)
        }}
        onPointerEnter={() => setMounted(true)}
      >
        <MenuIcon aria-hidden="true" />
      </Button>
      {mounted && (
        <MobileNavSheet
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            triggerRef.current?.focus()
          }}
        />
      )}
    </>
  )
}
