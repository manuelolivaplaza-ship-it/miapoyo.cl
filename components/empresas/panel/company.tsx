"use client"

import { BadgeCheckIcon, ExternalLinkIcon, GlobeIcon, HourglassIcon, MailCheckIcon, ShieldAlertIcon } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { EMPLOYER_STATUS_META, type PanelData } from "./model"
import { BTN_PRIMARY, BTN_SOFT, Card, CardTitle, CompanyMark, TEXTAREA, TonePill } from "./ui"
import type { PanelActions } from "./workspace"

export function CompanyView({ data, actions }: { data: PanelData; actions: PanelActions }) {
  const [note, setNote] = useState(data.companyNote)
  const [busy, setBusy] = useState(false)
  const employer = data.activeEmployer
  const canEdit = actions.can("manage_company")
  const status = employer ? EMPLOYER_STATUS_META[employer.status] : null
  const dirty = note.trim() !== data.companyNote.trim()

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-5">
        <Card className="p-6 sm:p-7">
          <div className="flex flex-wrap items-start gap-4">
            <CompanyMark name={data.companyName} className="size-14 rounded-2xl text-base" />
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
        </Card>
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
