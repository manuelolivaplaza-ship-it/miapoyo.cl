"use client"

import { BellIcon } from "lucide-react"
import Link from "next/link"
import { useEffect } from "react"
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
              const href = "/empleos/mis-ofertas?aviso=" + encodeURIComponent(notice.id) + "#resultados-job"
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
          {sheet ? <SheetClose asChild><Link href="/empleos/mis-ofertas" className="mt-1 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Ir a Mis ofertas</Link></SheetClose>
            : <Link href="/empleos/mis-ofertas" className="mt-1 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Ir a Mis ofertas</Link>}
        </div>
      )}
      <p className="border-t pt-3 text-xs text-muted-foreground">Correo y notificaciones push · Próximamente</p>
    </div>
  )
}

export function JobBell({ owner }: { owner: string }) {
  const state = useStoredJobs(owner)
  const active = Boolean(state?.profile.alerts && state.profile.roles.length)
  const { catalog } = useCatalog(active)
  useEffect(() => {
    if (!active || !catalog || !catalog.offers.length) return
    updateStoredJobs(owner, (previous) => previous ? discoverJobs(previous, catalog.offers, new Date()) : null)
  }, [owner, active, catalog, state?.profile])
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
