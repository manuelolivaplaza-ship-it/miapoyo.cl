"use client"

import { useEffect, useState } from "react"
import { SearchIcon, SendIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"

interface TalentMatch {
  anonymousId: string
  headline: string
  regionSlug: string | null
  comuna: string | null
  modality: string | null
  yearsExperience: number | null
  skills: string[]
  fitScore: number | null
  fitSummary: string[]
}

interface ContactRequestItem {
  id: string
  anonymousId: string
  offerId: string
  message: string
  status: string
  sharedContact: Record<string, unknown> | null
  sharedExpiresAt: string | null
  createdAt: string
}

export function TalentSearchTab({
  offers,
}: {
  offers: Array<{ id: string; title: string; availability: string }>
}) {
  const [offerId, setOfferId] = useState(offers[0]?.id ?? "")
  const [skill, setSkill] = useState("")
  const [comuna, setComuna] = useState("")
  const [modality, setModality] = useState("")
  const [items, setItems] = useState<TalentMatch[]>([])
  const [requests, setRequests] = useState<ContactRequestItem[]>([])
  const [remaining, setRemaining] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [contactTarget, setContactTarget] = useState<string | null>(null)
  const [contactMsg, setContactMsg] = useState("")
  const [feedback, setFeedback] = useState("")
  const [error, setError] = useState("")

  async function loadRequests() {
    const res = await fetch("/api/empresas/panel/talento/solicitudes", { cache: "no-store" })
    if (res.ok) {
      const data = (await res.json()) as { requests?: ContactRequestItem[] }
      setRequests(data.requests ?? [])
    }
  }

  useEffect(() => {
    let active = true
    fetch("/api/empresas/panel/talento/solicitudes", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ requests?: ContactRequestItem[] }>) : null))
      .then((data) => {
        if (active && data) setRequests(data.requests ?? [])
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  async function searchTalent(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const qs = new URLSearchParams()
      if (offerId) qs.set("offerId", offerId)
      if (skill.trim()) qs.set("skill", skill.trim())
      if (comuna.trim()) qs.set("comuna", comuna.trim())
      if (modality) qs.set("modality", modality)
      const res = await fetch(`/api/empresas/panel/talento?${qs.toString()}`, { cache: "no-store" })
      const data = (await res.json().catch(() => ({}))) as {
        items?: TalentMatch[]
        dailyViewsRemaining?: number
        message?: string
      }
      if (!res.ok) {
        setError(data.message ?? "No pudimos buscar perfiles.")
        return
      }
      setItems(data.items ?? [])
      setRemaining(data.dailyViewsRemaining ?? null)
    } finally {
      setBusy(false)
    }
  }

  async function sendContact(anonymousId: string) {
    if (!offerId) {
      setError("Selecciona primero un aviso para asociar la invitación.")
      return
    }
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const res = await fetch("/api/empresas/panel/talento/contactar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anonymousId, offerId, message: contactMsg }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos enviar la solicitud.")
        return
      }
      setFeedback(data.message ?? "Solicitud enviada.")
      setContactTarget(null)
      setContactMsg("")
      await loadRequests()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={searchTalent} className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-medium text-foreground">Búsqueda de talento con consentimiento</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Perfiles anónimos de personas que activaron su disponibilidad. Solo ves datos de contacto si aceptan tu
              solicitud.
            </p>
          </div>
          {remaining !== null && (
            <span className="rounded-full bg-[#FAFAFA] border border-black/[0.08] px-3 py-1 text-xs text-muted-foreground">
              Consultas restantes hoy: {remaining}
            </span>
          )}
        </div>

        {feedback && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{feedback}</p>}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

        <div className="grid gap-3 sm:grid-cols-4">
          <NativeSelect value={offerId} onChange={(e) => setOfferId(e.target.value)}>
            <NativeSelectOption value="">Todos los avisos</NativeSelectOption>
            {offers.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {o.title}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Input placeholder="Habilidad (ej. SQL, Excel)" value={skill} onChange={(e) => setSkill(e.target.value)} />
          <Input placeholder="Comuna (ej. Maipú)" value={comuna} onChange={(e) => setComuna(e.target.value)} />
          <NativeSelect value={modality} onChange={(e) => setModality(e.target.value)}>
            <NativeSelectOption value="">Cualquier modalidad</NativeSelectOption>
            <NativeSelectOption value="presencial">Presencial</NativeSelectOption>
            <NativeSelectOption value="hibrido">Híbrido</NativeSelectOption>
            <NativeSelectOption value="remoto">Remoto</NativeSelectOption>
          </NativeSelect>
        </div>

        <Button type="submit" disabled={busy} className="rounded-full bg-[#121210] text-white">
          <SearchIcon className="mr-1.5 size-3.5" aria-hidden="true" />
          {busy ? "Buscando..." : "Buscar talento compatible"}
        </Button>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-black/[0.06] pt-4">
            {items.map((item) => (
              <div key={item.anonymousId} className="space-y-2 rounded-xl border border-black/[0.08] p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.headline}</p>
                    <p className="text-muted-foreground">
                      {item.comuna || item.regionSlug || "Chile"} · {item.modality || "Flexible"} ·{" "}
                      {item.yearsExperience ?? 0} años de experiencia
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.fitScore !== null && (
                      <span className="rounded-full bg-[#121210] px-2.5 py-1 text-white">
                        Calce {item.fitScore}%
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setContactTarget(contactTarget === item.anonymousId ? null : item.anonymousId)}
                    >
                      <SendIcon className="mr-1 size-3" aria-hidden="true" />
                      Invitar a postular
                    </Button>
                  </div>
                </div>
                {item.skills.length > 0 && (
                  <p className="text-muted-foreground">Habilidades: {item.skills.join(", ")}</p>
                )}
                {contactTarget === item.anonymousId && (
                  <div className="space-y-2 border-t border-black/[0.06] pt-2">
                    <Textarea
                      rows={2}
                      placeholder="Mensaje claro sobre el cargo, jornada y condiciones (mín. 20 caracteres)..."
                      value={contactMsg}
                      onChange={(e) => setContactMsg(e.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || contactMsg.trim().length < 20}
                      onClick={() => void sendContact(item.anonymousId)}
                    >
                      Enviar solicitud de contacto
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </form>

      {requests.length > 0 && (
        <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-3">
          <h4 className="text-sm font-medium text-foreground">Solicitudes enviadas ({requests.length})</h4>
          <div className="space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="rounded-xl border border-black/[0.08] p-3 text-xs space-y-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-foreground">
                    Perfil {r.anonymousId} · Oferta {r.offerId}
                  </span>
                  <span className="rounded-full bg-black/[0.06] px-2 py-0.5">{r.status}</span>
                </div>
                {r.sharedContact && (
                  <p className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-900">
                    Contacto autorizado: {JSON.stringify(r.sharedContact)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
