"use client"

import { useEffect, useState } from "react"
import { EyeIcon, ShieldCheckIcon, ShieldOffIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

interface TalentView {
  id: string
  employer_name: string
  offer_id: string | null
  viewed_at: string
}

interface TalentRequest {
  id: string
  employer_id: string
  offer_id: string
  message: string
  status: string
  share_expires_at: string | null
  created_at: string
}

export function TalentConsentCard({
  defaultHeadline,
  defaultRegion,
  defaultSkills,
  defaultYears,
}: {
  defaultHeadline?: string
  defaultRegion?: string
  defaultSkills?: string[]
  defaultYears?: number | null
}) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [consentChecked, setConsentChecked] = useState(false)
  const [headline, setHeadline] = useState(defaultHeadline ?? "")
  const [regionSlug, setRegionSlug] = useState(defaultRegion ?? "")
  const [comuna, setComuna] = useState("")
  const [modality, setModality] = useState<"" | "presencial" | "hibrido" | "remoto">("")
  const [views, setViews] = useState<TalentView[]>([])
  const [requests, setRequests] = useState<TalentRequest[]>([])
  const [feedback, setFeedback] = useState("")
  const [error, setError] = useState("")

  async function refresh() {
    setLoading(true)
    try {
      const [tRes, sRes] = await Promise.all([
        fetch("/api/cuenta/talento", { cache: "no-store" }),
        fetch("/api/cuenta/talento/solicitudes", { cache: "no-store" }),
      ])
      if (tRes.ok) {
        const d = (await tRes.json()) as {
          talent?: {
            enabled?: boolean
            headline?: string | null
            regionSlug?: string | null
            comuna?: string | null
            modality?: "presencial" | "hibrido" | "remoto" | null
          }
        }
        if (d.talent) {
          setEnabled(Boolean(d.talent.enabled))
          setConsentChecked(Boolean(d.talent.enabled))
          if (d.talent.headline) setHeadline(d.talent.headline)
          if (d.talent.regionSlug) setRegionSlug(d.talent.regionSlug)
          if (d.talent.comuna) setComuna(d.talent.comuna)
          if (d.talent.modality) setModality(d.talent.modality)
        }
      }
      if (sRes.ok) {
        const sd = (await sRes.json()) as { views?: TalentView[]; requests?: TalentRequest[] }
        setViews(sd.views ?? [])
        setRequests(sd.requests ?? [])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      fetch("/api/cuenta/talento", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/cuenta/talento/solicitudes", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([tData, sData]) => {
        if (!active) return
        if (tData?.talent) {
          setEnabled(Boolean(tData.talent.enabled))
          setConsentChecked(Boolean(tData.talent.enabled))
          if (tData.talent.headline) setHeadline(tData.talent.headline)
          if (tData.talent.regionSlug) setRegionSlug(tData.talent.regionSlug)
          if (tData.talent.comuna) setComuna(tData.talent.comuna)
          if (tData.talent.modality) setModality(tData.talent.modality)
        }
        if (sData) {
          setViews(sData.views ?? [])
          setRequests(sData.requests ?? [])
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function saveOptIn(nextEnabled: boolean) {
    setSaving(true)
    setError("")
    setFeedback("")
    try {
      const res = await fetch("/api/cuenta/talento", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: nextEnabled,
          consentAccepted: nextEnabled ? consentChecked : false,
          consentText:
            "Autorizo mostrar mi perfil laboral anónimo (sin nombre, RUT ni contacto) a empresas verificadas en MiApoyo.",
          headline: headline.trim() || null,
          regionSlug: regionSlug.trim() || null,
          comuna: comuna.trim() || null,
          modality: modality || null,
          yearsExperience: defaultYears ?? null,
          skills: (defaultSkills ?? []).slice(0, 20),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos guardar tu preferencia.")
        return
      }
      setEnabled(nextEnabled)
      setFeedback(nextEnabled ? "Perfil anónimo activado para empresas verificadas." : "Perfil ocultado.")
      await refresh()
    } finally {
      setSaving(false)
    }
  }

  async function revokeInOneClick() {
    setSaving(true)
    setError("")
    setFeedback("")
    try {
      const res = await fetch("/api/cuenta/talento", { method: "DELETE" })
      if (!res.ok) {
        setError("No pudimos revocar tu consentimiento.")
        return
      }
      setEnabled(false)
      setConsentChecked(false)
      setFeedback("Consentimiento revocado. Tu perfil ya no aparece en búsquedas de empresas.")
      await refresh()
    } finally {
      setSaving(false)
    }
  }

  async function respondRequest(requestId: string, action: "accept" | "reject" | "block") {
    setSaving(true)
    setError("")
    setFeedback("")
    try {
      const body =
        action === "accept"
          ? { action: "accept", requestId, shareFields: ["name", "email", "phone", "cv_summary"], ttlDays: 30 }
          : { action, requestId }
      const res = await fetch("/api/cuenta/talento/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        setError("No pudimos registrar tu respuesta.")
        return
      }
      setFeedback(
        action === "accept"
          ? "Datos compartidos por 30 días."
          : action === "block"
            ? "Empresa bloqueada."
            : "Solicitud rechazada.",
      )
      await refresh()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 rounded-[1.75rem] bg-white p-5 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium tracking-[-0.015em] text-foreground sm:text-xl">Búsqueda de talento</h3>
          <p className="mt-1 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
            Por defecto está apagado. Si lo activas, empresas verificadas verán solo un perfil anónimo (cargo, comuna,
            años y habilidades), nunca tu nombre, RUT ni teléfono.
          </p>
        </div>
        {enabled && (
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void revokeInOneClick()}>
            <ShieldOffIcon className="mr-1.5 size-3.5" aria-hidden="true" />
            Revocar en 1 clic
          </Button>
        )}
      </div>

      {feedback && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{feedback}</p>}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="talent-headline" className="text-xs">Cargo objetivo</Label>
          <Input
            id="talent-headline"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Ej: Analista Contable"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="talent-comuna" className="text-xs">Comuna</Label>
          <Input
            id="talent-comuna"
            value={comuna}
            onChange={(e) => setComuna(e.target.value)}
            placeholder="Ej: Providencia"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="talent-modality" className="text-xs">Modalidad preferida</Label>
          <NativeSelect
            id="talent-modality"
            value={modality}
            onChange={(e) => setModality(e.target.value as "" | "presencial" | "hibrido" | "remoto")}
          >
            <NativeSelectOption value="">Cualquiera</NativeSelectOption>
            <NativeSelectOption value="presencial">Presencial</NativeSelectOption>
            <NativeSelectOption value="hibrido">Híbrido</NativeSelectOption>
            <NativeSelectOption value="remoto">Remoto</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>

      <label className="flex items-start gap-2.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3 text-xs text-foreground">
        <Checkbox
          checked={consentChecked}
          onCheckedChange={(v) => setConsentChecked(Boolean(v))}
          aria-label="Consentimiento búsqueda de talento"
        />
        <span>
          {/* Texto legal sujeto a revisión por abogado */}
          Autorizo voluntariamente mostrar mi perfil anónimo a empresas verificadas en MiApoyo para recibir invitaciones a
          cargos compatibles. Puedo revocar en cualquier momento conforme a la Ley 19.628 / 21.719.
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={saving || loading}
          onClick={() => void saveOptIn(true)}
          className="rounded-full bg-[#121210] text-white hover:bg-[#121210]/90"
        >
          <ShieldCheckIcon className="mr-1.5 size-4" aria-hidden="true" />
          {enabled ? "Actualizar perfil anónimo" : "Activar perfil anónimo"}
        </Button>
      </div>

      {requests.length > 0 && (
        <div className="space-y-2 border-t border-black/[0.06] pt-4">
          <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Solicitudes de contacto recibidas ({requests.length})
          </h4>
          {requests.map((req) => (
            <div key={req.id} className="space-y-2 rounded-xl border border-black/[0.08] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  Oferta {req.offer_id}
                </span>
                <span className="rounded-full bg-black/[0.06] px-2 py-0.5">{req.status}</span>
              </div>
              <p className="text-muted-foreground">{req.message}</p>
              {req.status === "pending" && (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={saving} onClick={() => void respondRequest(req.id, "accept")}>
                    Aceptar y compartir contacto (30d)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void respondRequest(req.id, "reject")}
                  >
                    Rechazar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void respondRequest(req.id, "block")}
                  >
                    Bloquear empresa
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {views.length > 0 && (
        <div className="space-y-1 border-t border-black/[0.06] pt-3 text-xs text-muted-foreground">
          <p className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <EyeIcon className="size-3.5" aria-hidden="true" />
            Empresas que vieron tu perfil anónimo recientemente ({views.length})
          </p>
          <ul className="space-y-1">
            {views.slice(0, 5).map((v) => (
              <li key={v.id}>
                {v.employer_name} · {v.viewed_at.slice(0, 10)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
