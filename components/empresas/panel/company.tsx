"use client"

import {
  BadgeCheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GlobeIcon,
  HourglassIcon,
  ImagePlusIcon,
  MailCheckIcon,
  ShieldAlertIcon,
  Trash2Icon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { track } from "@/lib/analytics"
import { generateQrSvg } from "@/lib/qr"
import { cn } from "@/lib/utils"
import { EMPLOYER_STATUS_META, type PanelData } from "./model"
import { BTN_PRIMARY, BTN_SOFT, Card, CardTitle, CompanyMark, TEXTAREA, TonePill } from "./ui"
import type { PanelActions } from "./workspace"

export function CompanyView({ data, actions }: { data: PanelData; actions: PanelActions }) {
  const [note, setNote] = useState(data.companyNote)
  const [busy, setBusy] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const [notifMode, setNotifMode] = useState<"inmediata" | "diaria">("inmediata")
  const [notifBusy, setNotifBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const employer = data.activeEmployer
  const canEdit = actions.can("manage_company")
  const isVerified = employer?.status === "verified" || employer?.status === "trusted"
  const status = employer ? EMPLOYER_STATUS_META[employer.status] : null
  const dirty = note.trim() !== data.companyNote.trim()
  const shareSlug = employer?.slug || data.companySlug || null
  const shortUrl = shareSlug ? `https://miapoyo.cl/e/${shareSlug}` : null
  const embedSnippet = shareSlug
    ? `<iframe src="https://miapoyo.cl/embed/empresas/${shareSlug}" width="100%" height="420" style="border:1px solid #e5e5e5;border-radius:12px" loading="lazy" title="Empleos en ${data.companyName.replaceAll('"', "")}"></iframe>`
    : null
  const qrSvg = useMemo(() => (shortUrl ? generateQrSvg(shortUrl, { size: 156, margin: 2 }) : ""), [shortUrl])

  useEffect(() => {
    if (actions.isDemo || !data.myRole) return
    let active = true
    fetch("/api/empresas/panel", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { notificationPrefs?: { instantApplicationEmail?: boolean } } | null) => {
        if (!active || !json?.notificationPrefs) return
        setNotifMode(json.notificationPrefs.instantApplicationEmail === false ? "diaria" : "inmediata")
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [actions.isDemo, data.myRole])

  async function updateNotifMode(mode: "inmediata" | "diaria") {
    if (notifMode === mode) return
    setNotifMode(mode)
    if (actions.isDemo) {
      actions.notify("Preferencia actualizada (modo demo).", "info")
      return
    }
    setNotifBusy(true)
    try {
      const res = await fetch("/api/empresas/panel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_notification_prefs",
          instantApplicationEmail: mode === "inmediata",
          dailyApplicationsDigest: mode === "diaria",
        }),
      })
      if (!res.ok) {
        actions.notify("No pudimos guardar tu preferencia de notificación.", "error")
        return
      }
      actions.notify(
        mode === "inmediata" ? "Recibirás un correo inmediato por cada postulación." : "Recibirás un resumen diario de postulaciones.",
        "success",
      )
    } catch {
      actions.notify("Sin conexión al guardar la preferencia.", "error")
    } finally {
      setNotifBusy(false)
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-5">
        <Card className="p-6 sm:p-7">
          <div className="flex flex-wrap items-start gap-4">
            <CompanyMark name={data.companyName} logoUrl={employer?.logo_url} logoUrl192={employer?.logo_url_192} className="size-14 rounded-2xl text-base" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-medium tracking-[-0.01em] text-foreground">{data.companyName}</h2>
                {status && <TonePill tone={status.tone}>{status.label}</TonePill>}
              </div>
              <p className="mt-1 text-[13px] text-muted-foreground">Así te reconocen quienes postulan en MiApoyo.</p>
            </div>
            {data.companySlug && (
              <a href={`/empresas/${data.companySlug}`} target="_blank" rel="noopener noreferrer" className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
                Ver ficha pública
                <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                <span className="sr-only">(se abre en otra pestaña)</span>
              </a>
            )}
          </div>
          <dl className="mt-6 grid gap-x-6 gap-y-4 border-t border-black/[0.06] pt-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">RUT</dt>
              <dd className="mt-0.5 text-foreground tabular-nums">{employer?.rut ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Dominio verificado</dt>
              <dd className="mt-0.5 text-foreground">{employer?.primary_domain ?? data.email.split("@")[1] ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Sitio web</dt>
              <dd className="mt-0.5 truncate text-foreground">
                {employer?.website ? (
                  <a href={employer.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline hover:underline-offset-4">
                    <GlobeIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {employer.website.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-6 sm:p-7">
          <CardTitle
            title="Logo de la empresa"
            hint="Se muestra en tus avisos, en tu ficha pública y en el directorio. Formatos PNG, JPG, WebP o SVG (máx. 2 MB)."
          />
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <CompanyLogo
              name={data.companyName}
              logoUrl={employer?.logo_url}
              logoUrl192={employer?.logo_url_192}
              size="lg"
            />
            <div className="min-w-0 flex-1 space-y-2">
              {isVerified && canEdit ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    aria-label="Seleccionar archivo de logo"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ""
                      if (!file) return
                      setLogoBusy(true)
                      await actions.uploadLogo(file)
                      setLogoBusy(false)
                    }}
                  />
                  <button
                    type="button"
                    disabled={logoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className={BTN_SOFT}
                  >
                    <ImagePlusIcon className="size-4" aria-hidden="true" />
                    {logoBusy ? "Subiendo…" : employer?.logo_url ? "Cambiar logo" : "Subir logo"}
                  </button>
                  {employer?.logo_url && (
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={async () => {
                        setLogoBusy(true)
                        await actions.removeLogo()
                        setLogoBusy(false)
                      }}
                      className={cn(BTN_SOFT, "text-[#b4233a]")}
                    >
                      <Trash2Icon className="size-4" aria-hidden="true" />
                      Quitar logo
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {!isVerified
                    ? "Disponible cuando la verificación de tu empresa esté aprobada."
                    : "Tu rol no tiene permiso para modificar el logo de la empresa."}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6 sm:p-7">
          <CardTitle
            title="Presentación de la empresa"
            hint="Aparece en tu ficha pública y junto a tus avisos. Cuenta en pocas líneas qué hacen, dónde están y cómo es su proceso de selección."
          />
          <form
            className="mt-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              await actions.saveNote(note.trim())
              setBusy(false)
            }}
          >
            <label htmlFor="company-note" className="sr-only">
              Presentación de la empresa
            </label>
            <textarea
              id="company-note"
              rows={6}
              maxLength={1200}
              disabled={!canEdit}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej.: Somos una empresa de logística con 3 centros de distribución. Respondemos todas las postulaciones en menos de una semana."
              className={TEXTAREA}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground tabular-nums">{note.length} / 1.200</span>
              {canEdit && (
                <button type="submit" disabled={busy || !dirty} className={BTN_PRIMARY}>
                  {busy ? "Guardando…" : "Guardar presentación"}
                </button>
              )}
            </div>
          </form>
        </Card>
      </div>

      <div className="space-y-5">
        {employer && (
          <Card className="p-6 sm:p-7">
            <CardTitle title="Verificación" hint="Protegemos a quienes postulan: solo empresas reales publican en MiApoyo." />
            <ol className="mt-5 space-y-4">
              <Step icon={MailCheckIcon} done title="Correo corporativo confirmado" body={`Ingresaste con ${data.email}.`} />
              <Step
                icon={employer.status === "suspended" ? ShieldAlertIcon : HourglassIcon}
                done={employer.status === "verified" || employer.status === "trusted"}
                current={employer.status === "pending_review"}
                alert={employer.status === "suspended"}
                title="Revisión de RUT y dominio"
                body={
                  employer.status === "suspended"
                    ? "La empresa está suspendida. Escríbenos para revisarlo."
                    : employer.status === "pending_review"
                      ? "En curso. Suele tomar 1 a 2 días hábiles."
                      : "Lista."
                }
              />
              <Step
                icon={BadgeCheckIcon}
                done={employer.status === "verified" || employer.status === "trusted"}
                title="Empresa verificada"
                body={`Publicas al instante, sin límite de avisos, y puedes buscar talento. Mientras tanto, hasta ${data.limits.unverifiedMaxOffers} avisos activos.`}
              />
            </ol>
          </Card>
        )}

        <Card className="p-6 sm:p-7">
          <CardTitle title="Tu acceso" />
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Correo</dt>
              <dd className="truncate text-foreground">{data.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Rol</dt>
              <dd className="text-foreground">{data.myRole ? { propietario: "Propietario", administrador: "Administrador", reclutador: "Reclutador", lector: "Solo lectura" }[data.myRole] : "Acceso por dominio"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Entras sin contraseña: cada vez te enviamos un enlace de un solo uso a tu correo. La sesión dura 7 días en este equipo.
          </p>
          {data.myRole && (
            <div className="mt-5 border-t border-black/[0.06] pt-4">
              <p className="text-xs font-medium text-foreground">Notificación de postulaciones</p>
              <div className="mt-2 inline-flex rounded-full bg-[#f4f5f7] p-1">
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => void updateNotifMode("inmediata")}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    notifMode === "inmediata" ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Inmediata
                </button>
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => void updateNotifMode("diaria")}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    notifMode === "diaria" ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Resumen diario
                </button>
              </div>
            </div>
          )}
        </Card>

        {shareSlug && shortUrl && embedSnippet && (
          <Card className="p-6 sm:p-7">
            <CardTitle
              title="Página de empleos para compartir"
              hint="Comparte tu enlace corto, código QR o inserta tus vacantes activas en tu sitio web."
            />
            <div className="mt-5 space-y-4">
              <div>
                <p className="text-xs text-muted-foreground">Enlace corto</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-xl bg-[#f4f5f7] px-3 py-2 text-xs text-foreground">{shortUrl}</code>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shortUrl)
                        actions.notify("Enlace corto copiado.", "success")
                      } catch {
                        actions.notify("No pudimos copiar el enlace.", "error")
                      }
                    }}
                    className={cn(BTN_SOFT, "min-h-9 shrink-0 px-3 text-xs")}
                  >
                    <CopyIcon className="size-3.5" aria-hidden="true" />
                    Copiar
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-black/[0.06] pt-4">
                <div
                  className="overflow-hidden rounded-xl border border-black/[0.08] bg-white p-2"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs text-muted-foreground">Código QR directo a tu ficha de empleos (ideal para locales o ferias).</p>
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement("a")
                      a.href = url
                      a.download = `${shareSlug}-qr.svg`
                      a.click()
                      URL.revokeObjectURL(url)
                    }}
                    className={cn(BTN_SOFT, "min-h-9 px-3 text-xs")}
                  >
                    <DownloadIcon className="size-3.5" aria-hidden="true" />
                    Descargar QR (SVG)
                  </button>
                </div>
              </div>

              <div className="border-t border-black/[0.06] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Insertar en tu sitio (iframe)</p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(embedSnippet)
                        track("embed_copy", { section: "empresas-panel" })
                        actions.notify("Código para insertar copiado.", "success")
                      } catch {
                        actions.notify("No pudimos copiar el código.", "error")
                      }
                    }}
                    className={cn(BTN_SOFT, "min-h-8 px-3 text-xs")}
                  >
                    <CopyIcon className="size-3.5" aria-hidden="true" />
                    Copiar código
                  </button>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-xl bg-[#f4f5f7] p-3 text-[11px] leading-relaxed text-foreground">
                  <code>{embedSnippet}</code>
                </pre>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}

function Step({
  icon: Icon,
  title,
  body,
  done,
  current,
  alert,
}: {
  icon: typeof MailCheckIcon
  title: string
  body: string
  done?: boolean
  current?: boolean
  alert?: boolean
}) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full",
          alert
            ? "bg-[var(--app-rose-soft)] text-[#b4233a]"
            : done
              ? "bg-[var(--app-mint)] text-white"
              : current
                ? "bg-[var(--app-orange-soft)] text-[#a4560a]"
                : "bg-[#f4f5f7] text-muted-foreground",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 pt-0.5">
        <span className="block text-sm font-medium text-foreground">
          {title}
          <span className="sr-only">{done ? " (listo)" : current ? " (en curso)" : " (pendiente)"}</span>
        </span>
        <span className="block text-xs leading-relaxed text-muted-foreground">{body}</span>
      </span>
    </li>
  )
}
