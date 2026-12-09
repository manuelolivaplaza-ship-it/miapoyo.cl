"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { EmployerRole, EmployerTeamMember } from "./types"

export function TeamRolesTab({ myRole }: { myRole: EmployerRole | null }) {
  const [members, setMembers] = useState<EmployerTeamMember[]>([])
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [role, setRole] = useState<EmployerRole>("reclutador")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const [err, setErr] = useState("")

  async function loadTeam() {
    const res = await fetch("/api/empresas/panel/equipo", { cache: "no-store" })
    if (res.ok) {
      const data = (await res.json()) as { members?: EmployerTeamMember[] }
      setMembers(data.members ?? [])
    }
  }

  useEffect(() => {
    let active = true
    fetch("/api/empresas/panel/equipo", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ members?: EmployerTeamMember[] }>) : null))
      .then((data) => {
        if (active && data) setMembers(data.members ?? [])
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const canManage = myRole === "propietario" || myRole === "administrador"

  async function inviteMember(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg("")
    setErr("")
    try {
      const res = await fetch("/api/empresas/panel/equipo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, role }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setErr(data.message ?? "No pudimos invitar al integrante.")
        return
      }
      setMsg(data.message ?? "Integrante agregado.")
      setEmail("")
      setName("")
      await loadTeam()
    } finally {
      setBusy(false)
    }
  }

  async function changeRole(memberId: string, nextRole: EmployerRole) {
    setBusy(true)
    setErr("")
    try {
      const res = await fetch("/api/empresas/panel/equipo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, role: nextRole }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) setErr(data.message ?? "No pudimos actualizar el rol.")
      else await loadTeam()
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(memberId: string) {
    setBusy(true)
    setErr("")
    try {
      const res = await fetch(`/api/empresas/panel/equipo?memberId=${encodeURIComponent(memberId)}`, {
        method: "DELETE",
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) setErr(data.message ?? "No pudimos desvincular al integrante.")
      else await loadTeam()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-black/[0.09] bg-background p-5">
      <div>
        <h3 className="text-base font-medium text-foreground">Equipo y roles de la empresa</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Propietario (gestión total), Administrador (avisos y equipo), Reclutador (avisos y postulaciones) y Analista
          (solo lectura de estadísticas).
        </p>
      </div>

      {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{msg}</p>}
      {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{err}</p>}

      {canManage && (
        <form onSubmit={inviteMember} className="grid gap-3 sm:grid-cols-4">
          <Input
            required
            type="email"
            placeholder="correo@empresa.cl"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input placeholder="Nombre (opcional)" value={name} onChange={(e) => setName(e.target.value)} />
          <NativeSelect value={role} onChange={(e) => setRole(e.target.value as EmployerRole)}>
            <NativeSelectOption value="administrador">Administrador</NativeSelectOption>
            <NativeSelectOption value="reclutador">Reclutador</NativeSelectOption>
            <NativeSelectOption value="lector">Lector (solo métricas)</NativeSelectOption>
            {myRole === "propietario" && <NativeSelectOption value="propietario">Propietario</NativeSelectOption>}
          </NativeSelect>
          <Button type="submit" disabled={busy} className="rounded-full bg-[#121210] text-white">
            Invitar al equipo
          </Button>
        </form>
      )}

      <div className="space-y-2">
        {members.map((m) => (
          <div
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.08] p-3 text-xs"
          >
            <div>
              <p className="font-medium text-foreground">{m.full_name || m.email}</p>
              <p className="text-muted-foreground">{m.email} · Estado: {m.status}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canManage ? (
                <>
                  <NativeSelect
                    value={m.role}
                    disabled={busy}
                    onChange={(e) => void changeRole(m.id, e.target.value as EmployerRole)}
                  >
                    <NativeSelectOption value="propietario">Propietario</NativeSelectOption>
                    <NativeSelectOption value="administrador">Administrador</NativeSelectOption>
                    <NativeSelectOption value="reclutador">Reclutador</NativeSelectOption>
                    <NativeSelectOption value="lector">Lector</NativeSelectOption>
                  </NativeSelect>
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void removeMember(m.id)}>
                    Quitar
                  </Button>
                </>
              ) : (
                <span className="rounded-full bg-black/[0.06] px-2.5 py-1">{m.role}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
