"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ChatHistory } from "@/components/assistant/chat-history"
import { OfferCard } from "@/components/jobs/job-card"
import { EmptyState, LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { accountRequest, getAccount, setAccount } from "@/lib/account/session"
import { clearLocalData, clearOpenWorkspace, exportLocalData, localInboxStore } from "@/lib/alerts/store"
import type { LocalProfile } from "@/lib/alerts/types"
import { useAlerts, useInbox, useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { onlyActiveOffers } from "@/lib/jobs/expiry"
import { accountKey, readStoredJobsFor, updateStoredJobs } from "@/lib/jobs/personal-store"
import { exportEncryptedCv, removeAccountCv } from "@/lib/resume/storage"
import { ConfirmDialog } from "./confirm-dialog"
import { LoginRequired } from "./login-required"
import { PushComingSoon } from "./push-coming-soon"
import { alertDetails, alertTitle } from "./summary"
import type { CargoOption, RegionOption } from "./types"

interface PanelViewProps {
  cargos: CargoOption[]
  regions: RegionOption[]
  /** true si hay al menos una fuente de ofertas con permiso (hoy ninguna). */
  hasSources: boolean
}

export function PanelView(props: PanelViewProps) {
  const { ready, profile } = useProfile()
  if (!ready) return <LoadingRows rows={3} label="Cargando tu panel" />
  if (!profile) {
    return (
      <div className="max-w-2xl">
        <LoginRequired what="ver tu panel" />
      </div>
    )
  }
  return <Panel key={profile.id} {...props} profile={profile} />
}

function Panel({ cargos, regions, hasSources, profile }: PanelViewProps & { profile: LocalProfile }) {
  const router = useRouter()
  const { alerts } = useAlerts()
  const { items } = useInbox()
  const [showArchived, setShowArchived] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [accountAction, setAccountAction] = useState(false)
  // Fecha fijada al montar: el filtro de vencidas no cambia en cada render.
  const [now] = useState(() => new Date())

  const visible = onlyActiveOffers(
    items.map((i) => ({ ...i, validThrough: i.offer.validThrough })),
    now,
  )
  const unreadTotal = visible.filter((i) => !i.read && !i.archived).length

  const viewed = useRef(new Set<string>())
  useEffect(() => {
    for (const a of alerts) {
      const count = visible.filter((i) => i.alertId === a.id && !i.archived).length
      if (count > 0 && !viewed.current.has(a.id)) {
        viewed.current.add(a.id)
        track("alert_match_view", { cargo: a.cargos.join(",") || "todos", count })
      }
    }
  })

  async function onExport() {
    if (accountAction) return
    setAccountAction(true)
    setMessage(null)
    try {
      const cloud = await accountRequest<object>("/api/cuenta/datos")
      if (getAccount()?.id !== profile.id) return
      const owner = accountKey(profile.email)
      const cvCifrado = owner ? await exportEncryptedCv(owner) : null
      if (getAccount()?.id !== profile.id) return
      const records = { exportadoEl: new Date().toISOString(), ...cloud, navegador: { ...exportLocalData(), empleo: readStoredJobsFor(owner), cvCifrado } }
      const blob = new Blob([JSON.stringify(records, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "miapoyo-mis-datos.json"
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setMessage("Tu archivo de datos está listo.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos exportar tus datos.")
    } finally { setAccountAction(false) }
  }

  async function onDelete() {
    if (accountAction) return
    setAskDelete(false)
    setAccountAction(true)
    setMessage(null)
    try {
      await accountRequest("/api/cuenta/datos", { method: "DELETE" })
      if (getAccount()?.id === profile.id) {
        clearLocalData()
        const owner = accountKey(profile.email)
        if (owner) {
          updateStoredJobs(owner, () => null)
          await removeAccountCv(owner).catch(() => undefined)
        }
        if (getAccount()?.id === profile.id) setAccount(null, true)
      }
      router.push("/")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos eliminar tu cuenta.")
    } finally { setAccountAction(false) }
  }

  async function onSignOut() {
    if (accountAction) return
    setAccountAction(true)
    setMessage(null)
    try {
      await accountRequest("/api/cuenta", { method: "DELETE" })
      clearOpenWorkspace()
      if (getAccount()?.id === profile.id) setAccount(null, true)
      router.push("/ingresar")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos cerrar tu sesión.")
    } finally { setAccountAction(false) }
  }

  return (
    <>
      <Tabs defaultValue="avisos">
        <TabsList className="h-11 max-w-full overflow-x-auto">
          <TabsTrigger value="avisos" className="px-4">
            Centro de avisos
            {unreadTotal > 0 && <span className="ml-1.5 tabular-nums text-muted-foreground">({unreadTotal})</span>}
          </TabsTrigger>
          <TabsTrigger value="cv" className="px-4">
            CV
          </TabsTrigger>
          <TabsTrigger value="chats" className="px-4">
            Chats guardados
          </TabsTrigger>
        </TabsList>

        <TabsContent value="avisos" className="mt-6 grid gap-6">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
            <p className="min-w-40 flex-1 text-sm text-muted-foreground">Encuentra aquí los avisos nuevos de tu perfil de búsqueda.</p>
            <Button asChild variant="outline"><Link href="/empleos/avisos">Abrir avisos de empleo</Link></Button>
          </div>
          {!hasSources && (
            <p className="rounded-xl border border-dashed p-5 text-sm">
              Estamos sumando fuentes de ofertas con permiso. Tus preferencias quedan guardadas.
            </p>
          )}
          {alerts.length === 0 ? (
            <EmptyState
              title="Aún no tienes alertas"
              description="Puedes configurar tu búsqueda personalizada y recibir avisos dentro de MiApoyo."
              action={
                <Button asChild>
                  <Link href="/empleos/mis-ofertas">Configurar mi búsqueda</Link>
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Label className="flex min-h-10 items-center gap-3 font-normal">
                  <Checkbox checked={showArchived} onCheckedChange={(v) => setShowArchived(v === true)} />
                  Mostrar archivados
                </Label>
                <Button asChild variant="outline">
                  <Link href="/alertas">Administrar alertas</Link>
                </Button>
              </div>
              <ul className="grid gap-4">
                {alerts.map((alert) => {
                  const mine = visible.filter((i) => i.alertId === alert.id && (showArchived || !i.archived))
                  const unread = mine.filter((i) => !i.read && !i.archived).length
                  return (
                    <li key={alert.id}>
                      <section aria-label={`Avisos de ${alertTitle(alert, cargos)}`} className="rounded-xl border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="font-semibold">{alertTitle(alert, cargos)}</h2>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              {alertDetails(alert, regions)}
                              {!alert.active && " · en pausa"}
                            </p>
                          </div>
                          <p className="text-sm tabular-nums">
                            {unread} sin leer
                          </p>
                        </div>
                        {mine.length === 0 ? (
                          <p className="mt-4 text-sm text-muted-foreground">Sin ofertas por ahora.</p>
                        ) : (
                          <ul className="mt-4 grid gap-3">
                            {mine.map((i) => (
                              <li key={i.id}>
                                <OfferCard
                                  offer={i.offer}
                                  regionName={regions.find((r) => r.slug === i.offer.regionSlug)?.name ?? i.offer.regionSlug}
                                  reasons={i.reasons}
                                >
                                  <div className="mt-4 flex flex-wrap gap-2">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => localInboxStore.save({ ...i, read: !i.read })}
                                    >
                                      {i.read ? "Marcar como no leída" : "Marcar como leída"}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => localInboxStore.save({ ...i, archived: !i.archived })}
                                    >
                                      {i.archived ? "Desarchivar" : "Archivar"}
                                    </Button>
                                  </div>
                                </OfferCard>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <section aria-labelledby="canales" className="rounded-xl border p-5">
            <h2 id="canales" className="font-semibold">
              Canales de aviso
            </h2>
            <p className="mt-2 flex min-h-10 items-center text-sm">En la app: activo</p>
            <p className="flex min-h-10 items-center text-sm text-muted-foreground">
              Correo
              <span className="ml-3 rounded-md border border-dashed border-foreground/40 px-1.5 text-xs">Próximamente</span>
            </p>
            <div className="text-sm">
              <PushComingSoon source="panel" />
            </div>
          </section>
        </TabsContent>

        <TabsContent value="cv" className="mt-6">
          <section aria-labelledby="p-cv" className="max-w-xl rounded-xl border p-6">
            <h2 id="p-cv" className="font-semibold">
              Tu currículum
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Abre el editor y entra a «Mis datos» para recuperar, exportar o borrar la copia cifrada que guardaste en este navegador.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/cv/crear/editor">Abrir el editor de CV</Link>
            </Button>
          </section>
        </TabsContent>

        <TabsContent value="chats" className="mt-6">
          <section aria-labelledby="p-chats" className="max-w-2xl space-y-4 rounded-xl border p-6">
            <h2 id="p-chats" className="font-semibold">
              Conversaciones guardadas
            </h2>
            <ChatHistory />
            <Button asChild variant="outline">
              <Link href="/asistente">Abrir el asistente</Link>
            </Button>
          </section>
        </TabsContent>
      </Tabs>

      <section aria-labelledby="mis-datos" className="mt-10 max-w-2xl rounded-xl border p-5">
        <h2 id="mis-datos" className="font-semibold">
          Tus datos
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Exporta tu perfil y tus conversaciones guardadas junto con los datos que tienes en este navegador. Puedes eliminar tu cuenta desde aquí.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExport} disabled={accountAction}>
            Exportar mis datos
          </Button>
          <Button variant="outline" onClick={() => setAskDelete(true)} disabled={accountAction}>
            Eliminar mis datos
          </Button>
          <Button variant="ghost" onClick={onSignOut} disabled={accountAction}>Cerrar sesión</Button>
        </div>
        <div aria-live="polite">{message && <p className="mt-3 text-sm">{message}</p>}</div>
      </section>

      <ConfirmDialog
        open={askDelete}
        title="¿Eliminar tus datos?"
        description="Se borrarán tu cuenta, tu perfil y tus conversaciones guardadas, además de tus datos de MiApoyo en este navegador. Descarga antes una copia si quieres conservarlos. Esta acción es definitiva."
        confirmLabel="Eliminar mis datos"
        onConfirm={onDelete}
        onCancel={() => setAskDelete(false)}
      />
    </>
  )
}
