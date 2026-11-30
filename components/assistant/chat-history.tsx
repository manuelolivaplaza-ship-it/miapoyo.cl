"use client"

import { MessageSquareIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { accountRequest } from "@/lib/account/session"
import type { ChatHistoryPage } from "@/lib/assistant/history"

const historyUrl = "/api/chat/history"
const dateLabel = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeZone: "America/Santiago" })

export function ChatHistory({ onOpen, onDeleted, opening }: {
  onOpen?: (id: string) => void
  onDeleted?: (id: string) => void
  opening?: boolean
}) {
  const [page, setPage] = useState<ChatHistoryPage | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    accountRequest<ChatHistoryPage>(historyUrl, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setPage(result) })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [refresh])

  async function loadMore() {
    if (pending || page?.nextOffset == null) return
    setPending(true)
    setError("")
    try {
      const result = await accountRequest<ChatHistoryPage>(`${historyUrl}?offset=${page.nextOffset}`)
      setPage((current) => ({
        chats: [...(current?.chats ?? []), ...result.chats.filter(({ id }) => !current?.chats.some((chat) => chat.id === id))],
        nextOffset: result.nextOffset,
      }))
    } catch (error) {
      setError(error instanceof Error ? error.message : "No pudimos cargar más conversaciones.")
    } finally { setPending(false) }
  }

  async function remove(id: string) {
    if (pending) return
    setPending(true)
    setError("")
    try {
      await accountRequest(`${historyUrl}?id=${id}`, { method: "DELETE" })
      setConfirm(null)
      setPage((current) => current && { ...current, chats: current.chats.filter((chat) => chat.id !== id) })
      setRefresh((value) => value + 1)
      onDeleted?.(id)
    } catch (error) {
      setError(error instanceof Error ? error.message : "No pudimos eliminar la conversación.")
    } finally { setPending(false) }
  }

  return (
    <div className="space-y-3">
      {!page && !error && <p role="status" className="text-sm text-muted-foreground">Cargando conversaciones…</p>}
      {page && page.chats.length === 0 && <p className="text-sm text-muted-foreground">Cuando guardes una conversación desde el asistente, aparecerá aquí.</p>}
      {page && page.chats.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {page.chats.map(({ id, title, updatedAt }) => (
            <li key={id} className="p-2">
              <div className="flex items-center gap-2">
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(id)} disabled={opening || pending} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left hover:bg-muted">
                    <MessageSquareIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate text-sm font-medium">{title}</span>
                  </button>
                ) : (
                  <Link href={`/asistente?chat=${id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 hover:bg-muted">
                    <MessageSquareIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate text-sm font-medium">{title}</span>
                  </Link>
                )}
                <time dateTime={updatedAt} className="hidden text-xs text-muted-foreground sm:block">{dateLabel.format(new Date(updatedAt))}</time>
                <Button type="button" variant="ghost" size="icon-lg" aria-label={`Eliminar conversación: ${title}`} disabled={pending || opening} onClick={() => setConfirm(id)}>
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </div>
              {confirm === id && (
                <div className="flex flex-wrap items-center gap-2 p-2">
                  <p className="mr-auto text-sm">¿Eliminar esta conversación?</p>
                  <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirm(null)}>Cancelar</Button>
                  <Button type="button" disabled={pending} onClick={() => void remove(id)}>Eliminar</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-muted-foreground">{error}</p>
          {!page && <Button type="button" variant="outline" onClick={() => { setError(""); setRefresh((value) => value + 1) }}>Reintentar</Button>}
        </div>
      )}
      {page?.nextOffset != null && <Button type="button" variant="outline" disabled={pending || opening} onClick={loadMore}>Cargar más</Button>}
    </div>
  )
}
