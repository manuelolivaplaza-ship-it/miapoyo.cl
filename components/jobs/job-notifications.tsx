"use client"

import { BellIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useProfile } from "@/lib/alerts/use-local"
import { HIGH_MATCH, JOB_MATCH_VERSION, type PersonalJobs } from "@/lib/jobs/catalog-model"
import { useCatalog } from "@/lib/jobs/catalog-client"
import { accountKey, updateStoredJobs, useStoredJobs } from "@/lib/jobs/personal-store"
import { discoverJobs } from "@/lib/jobs/search-ranking"

function mark(owner: string, id?: string) {
  updateStoredJobs(owner, (current) => {
    if (!current || !current.notifications.some((notice) => !notice.read && (!id || notice.id === id))) return current
    return { ...current, notifications: current.notifications.map((notice) => !id || notice.id === id ? { ...notice, read: true } : notice) }
  })
  void fetch("/api/app/notificaciones", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(id ? { offerId: id } : { all: true }),
  }).catch(() => undefined)
}

function Inbox({ owner, state, sheet }: { owner: string; state: PersonalJobs | null; sheet?: boolean }) {
  const entries = state?.matchVersion === JOB_MATCH_VERSION ? state.notifications : []
  return (
    <div className="min-w-0 space-y-4">
      {entries.length ? (
        <>
          <Button type="button" variant="ghost" className="h-10" disabled={entries.every(({ read }) => read)} onClick={() => mark(owner)}>
            Marcar todos como leídos
          </Button>
          <ul className="space-y-2">
            {entries.map((notice) => {
              const href = "/app/empleos"
              const link = (
                <Link href={href} prefetch={false} onClick={() => mark(owner, notice.id)}
                  className="block min-h-12 rounded-xl border p-3 hover:bg-muted/60">
                  <span className="block text-xs font-medium text-muted-foreground">{notice.read ? "Calce alto" : "Nuevo aviso"} · {notice.score}/100</span>
                  <span className="mt-1 block text-sm font-semibold wrap-anywhere">{notice.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground wrap-anywhere">{notice.company}</span>
                </Link>
              )
              return <li key={notice.id}>{sheet ? <SheetClose asChild>{link}</SheetClose> : link}</li>
            })}
          </ul>
        </>
      ) : (
        <div className="rounded-xl border border-dashed p-4">
          <p className="font-semibold">Aún no tienes avisos</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {state?.profile.alerts
              ? "Mientras MiApoyo esté abierto, te avisaremos cuando detectemos ofertas con " + HIGH_MATCH + " puntos o más y datos suficientes para respaldar el calce."
              : "Guarda tu perfil de búsqueda y activa los avisos en la app."}
          </p>
          {sheet ? <SheetClose asChild><Link href="/app/empleos" className="mt-1 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Ir a mi radar de empleos</Link></SheetClose>
            : <Link href="/app/empleos" className="mt-1 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Ir a mi radar de empleos</Link>}
        </div>
      )}
      <p className="border-t pt-3 text-xs text-muted-foreground">Avisos activos en tu Radar de MiApoyo según tu perfil guardado.</p>
    </div>
  )
}

interface CloudNotice {
  offerId: string
  title: string
  company: string
  score: number
  read: boolean
  foundAt: string
}

// La campana vive en el encabezado de todas las páginas: el catálogo se pide cuando el navegador queda
// libre, sin competir con la carga de la página que la persona abrió.
function useIdleReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setReady(true), { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(() => setReady(true), 2000)
    return () => window.clearTimeout(timer)
  }, [])
  return ready
}

export function JobBell({ owner }: { owner: string }) {
  const state = useStoredJobs(owner)
  const active = Boolean(state?.profile.alerts && state.profile.roles.length)
  const idle = useIdleReady()
  const { catalog } = useCatalog(active && idle)
  useEffect(() => {
    if (!active || !catalog || !catalog.offers.length) return
    updateStoredJobs(owner, (previous) => previous ? discoverJobs(previous, catalog.offers, new Date()) : null)
  }, [owner, active, catalog, state?.profile])
  useEffect(() => {
    if (!owner) return
    let cancelled = false
    void fetch("/api/app/notificaciones", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { notifications?: CloudNotice[] } | null) => {
        if (cancelled || !data?.notifications?.length) return
        const cloud = data.notifications.filter((item) => item.score >= HIGH_MATCH && item.score <= 100)
        if (!cloud.length) return
        updateStoredJobs(owner, (previous) => {
          if (!previous) return previous
          const existing = new Map(previous.notifications.map((n) => [n.id, n]))
          const merged = [...previous.notifications]
          let changed = false
          for (const item of cloud) {
            if (existing.has(item.offerId)) continue
            merged.push({
              id: item.offerId,
              title: item.title,
              company: item.company,
              score: item.score,
              foundAt: item.foundAt,
              read: item.read,
            })
            changed = true
          }
          if (!changed) return previous
          merged.sort((a, b) => b.foundAt.localeCompare(a.foundAt))
          return { ...previous, matchVersion: JOB_MATCH_VERSION, notifications: merged.slice(0, 40) }
        })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [owner])
  const unread = state?.matchVersion === JOB_MATCH_VERSION ? state.notifications.filter(({ read }) => !read).length : 0

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button type="button" aria-label={unread ? "Avisos de empleo, " + unread + " sin leer" : "Avisos de empleo"}
          className="glass pointer-events-auto relative inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-muted">
          <BellIcon className="size-[1.05rem]" aria-hidden="true" />
          {unread > 0 && <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold leading-5 text-primary-foreground" aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-md gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Avisos de empleo</SheetTitle>
          <SheetDescription>Coincidencias de tu perfil que detectó MiApoyo.</SheetDescription>
        </SheetHeader>
        <div className="p-4"><Inbox owner={owner} state={state} sheet /></div>
      </SheetContent>
    </Sheet>
  )
}

export function JobNotificationsPage() {
  const { profile } = useProfile()
  const owner = accountKey(profile?.email)
  const state = useStoredJobs(owner)
  return <Inbox owner={owner} state={state} />
}
