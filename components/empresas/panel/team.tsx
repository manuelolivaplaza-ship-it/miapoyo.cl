"use client"

import { Trash2Icon, UserPlusIcon } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { EMPLOYER_ROLES } from "@/lib/empresas/roles"
import { fmtDate, ROLE_HINT, ROLE_LABEL, type EmployerRole, type PanelData } from "./model"
import { BTN_PRIMARY, Card, CardTitle, Field, ICON_BTN, INPUT, PersonAvatar } from "./ui"
import type { PanelActions } from "./workspace"

interface Member {
  id: string
  email: string
  full_name: string | null
  role: EmployerRole
  status: string
  created_at: string
}

export function TeamView({ data, actions }: { data: PanelData; actions: PanelActions }) {
  const [members, setMembers] = useState<Member[] | null>(actions.isDemo ? demoMembers(data.email) : null)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<EmployerRole>("reclutador")
  const [busy, setBusy] = useState(false)
  const [previewUrl, setPreviewUrl] = useState("")
  const canManage = actions.can("manage_team")
  const domain = data.activeEmployer?.primary_domain ?? ""

  const load = useCallback(async () => {
    if (actions.isDemo) return
    const res = await fetch("/api/empresas/panel/equipo", { cache: "no-store" }).catch(() => null)
    if (!res || !res.ok) {
      setMembers([])
      return
    }
    const json = (await res.json()) as { members?: Member[] }
    setMembers(json.members ?? [])
  }, [actions.isDemo])

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load())
    return () => cancelAnimationFrame(frame)
  }, [load])

  async function call(method: "POST" | "DELETE", body?: Record<string, unknown>, query = "") {
    if (actions.isDemo) {
      actions.notify("Modo demostración: el cambio no se guarda.", "info")
      return { ok: false }
    }
    const res = await fetch(`/api/empresas/panel/equipo${query}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null)
    const json = res ? ((await res.json().catch(() => ({}))) as { message?: string; previewUrl?: string }) : {}
    if (!res || !res.ok) {
      actions.notify(json.message ?? "No pudimos completar la acción.", "error")
      return { ok: false }
    }
    return { ok: true, ...json }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setPreviewUrl("")
    const res = await call("POST", { action: "invite", email: email.trim(), role })
    setBusy(false)
    if (!res.ok) return
    actions.notify(`Invitación enviada a ${email.trim()}.`, "success")
    if ("previewUrl" in res && typeof res.previewUrl === "string") setPreviewUrl(res.previewUrl)
    setEmail("")
    await load()
  }

  const owners = members?.filter((m) => m.role === "propietario" && m.status === "active").length ?? 0

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Card className="p-6 sm:p-7" aria-labelledby="equipo-titulo">
        <CardTitle id="equipo-titulo" title="Tu equipo" hint="Cada persona entra con su propio correo y ve solo lo que su rol permite." />
        {members === null ? (
          <div className="mt-5 space-y-3" aria-busy="true">
            {[0, 1].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-black/[0.04]" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-[#f4f5f7] p-5 text-sm text-muted-foreground">No pudimos cargar el equipo.</p>
        ) : (
          <ul className="mt-4 divide-y divide-black/[0.06]">
            {members.map((m) => {
              const isMe = m.email.toLowerCase() === data.email.toLowerCase()
              const lastOwner = m.role === "propietario" && owners <= 1
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3.5">
                  <PersonAvatar name={m.full_name || m.email} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {m.full_name || m.email.split("@")[0]}
                      {isMe && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(tú)</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {m.email}
                      {m.status === "pending" ? " · invitación pendiente" : ` · desde ${fmtDate(m.created_at)}`}
                    </span>
                  </span>
                  {canManage && !isMe && !lastOwner ? (
                    <>
                      <label className="sr-only" htmlFor={`rol-${m.id}`}>
                        Rol de {m.email}
                      </label>
                      <select
                        id={`rol-${m.id}`}
                        value={m.role}
                        onChange={async (e) => {
                          const res = await call("POST", { action: "change_role", memberId: m.id, role: e.target.value })
                          if (res.ok) {
                            actions.notify("Rol actualizado.", "success")
                            await load()
                          }
                        }}
                        className={cn(INPUT, "min-h-9 w-auto bg-white py-0 text-[13px]")}
                      >
                        {EMPLOYER_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Quitar a ${m.email} del equipo`}
                        onClick={async () => {
                          if (!window.confirm(`¿Quitar a ${m.email} del equipo? Perderá el acceso al panel.`)) return
                          const res = await call("DELETE", undefined, `?memberId=${encodeURIComponent(m.id)}`)
                          if (res.ok) {
                            actions.notify("Persona quitada del equipo.", "success")
                            await load()
                          }
                        }}
                        className={cn(ICON_BTN, "hover:bg-[var(--app-rose-soft)] hover:text-[#b4233a]")}
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded-full bg-black/[0.05] px-2.5 py-1 text-xs font-medium text-foreground">{ROLE_LABEL[m.role]}</span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {canManage ? (
        <Card className="p-6 sm:p-7" aria-labelledby="invitar-titulo">
          <CardTitle id="invitar-titulo" title="Invitar a alguien" hint={domain ? `Debe usar un correo @${domain}.` : undefined} />
          <form onSubmit={invite} className="mt-5 space-y-5">
            <Field label="Correo" htmlFor="invite-email">
              <input
                id="invite-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={domain ? `nombre@${domain}` : "nombre@tuempresa.cl"}
                className={INPUT}
              />
            </Field>
            <fieldset>
              <legend className="mb-2 text-[13px] font-medium text-foreground">Rol</legend>
              <div className="grid gap-2">
                {EMPLOYER_ROLES.filter((r) => r !== "propietario" || data.myRole === "propietario").map((r) => (
                  <label
                    key={r}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 transition-[box-shadow,background-color]",
                      role === r ? "bg-white shadow-[inset_0_0_0_2px_var(--app-ink)]" : "bg-[#f4f5f7] hover:bg-[#eef0f3]",
                    )}
                  >
                    <input type="radio" name="invite-role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 accent-[var(--app-ink)]" />
                    <span>
                      <span className="block text-sm font-medium text-foreground">{ROLE_LABEL[r]}</span>
                      <span className="block text-xs text-muted-foreground">{ROLE_HINT[r]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
              <UserPlusIcon className="size-4" aria-hidden="true" />
              {busy ? "Enviando…" : "Enviar invitación"}
            </button>
            {previewUrl && (
              <p className="rounded-2xl bg-[var(--app-sky-soft)] p-3 text-xs break-all text-[#0c6aa8]">
                Enlace de desarrollo: <a href={previewUrl} className="font-medium underline">{previewUrl}</a>
              </p>
            )}
          </form>
        </Card>
      ) : (
        <Card className="p-6 sm:p-7">
          <CardTitle title="Roles" hint="Solo propietarios y administradores pueden invitar personas o cambiar roles." />
          <ul className="mt-4 space-y-2.5">
            {EMPLOYER_ROLES.map((r) => (
              <li key={r} className="text-sm">
                <span className="font-medium text-foreground">{ROLE_LABEL[r]}:</span> <span className="text-muted-foreground">{ROLE_HINT[r]}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function demoMembers(email: string): Member[] {
  const now = Date.now()
  return [
    { id: "m1", email, full_name: "Carolina Pizarro", role: "propietario", status: "active", created_at: new Date(now - 40 * 86_400_000).toISOString() },
    { id: "m2", email: "rrhh@andeslogistica.cl", full_name: "Rodrigo Álvarez", role: "reclutador", status: "active", created_at: new Date(now - 12 * 86_400_000).toISOString() },
    { id: "m3", email: "gerencia@andeslogistica.cl", full_name: null, role: "lector", status: "pending", created_at: new Date(now - 86_400_000).toISOString() },
  ]
}
