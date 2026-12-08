import fs from "node:fs/promises"
import path from "node:path"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireAdmin } from "@/lib/account/admin"
import { acceptsMutation, privateJson } from "@/lib/account/server"

const requestSchema = z.object({
  action: z.enum(["approve_proposal", "reject_proposal", "approve_source", "reject_source", "set_permission_date"]),
  id: z.string().trim().min(2).max(120),
  nombre: z.string().trim().max(160).optional(),
  ats: z.string().trim().max(60).optional(),
  endpoint: z.string().trim().max(600).optional(),
  dominioEmpresa: z.string().trim().max(180).optional(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

interface DecisionesFile {
  approved: Array<{
    id: string
    nombre?: string
    ats?: string
    endpoint?: string
    dominioEmpresa?: string
    estado: "activa"
    approvedAt: string
  }>
  rejected: string[]
  permissionRequests: Record<string, string>
}

async function resolveAdmin(): Promise<{ ok: true; email: string } | { ok: false; response: Response }> {
  const res = (await requireAdmin()) as unknown
  if (!res) {
    return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
  }
  if (res instanceof Response) return { ok: false, response: res }
  if (typeof res === "object" && res !== null) {
    const obj = res as { error?: Response; ok?: boolean; user?: { email?: string | null }; email?: string | null }
    if (obj.error instanceof Response) return { ok: false, response: obj.error }
    if (obj.ok === false) {
      return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
    }
    return { ok: true, email: obj.user?.email ?? obj.email ?? "admin" }
  }
  return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
}

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { base: url.replace(/\/+$/, ""), key } : null
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }
  const admin = await resolveAdmin()
  if (!admin.ok) return admin.response

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Parámetros inválidos." }, 400)
  }

  const data = parsed.data
  const decisionsPath = path.join(process.cwd(), "data/config/fuentes-decisiones.json")

  let decisions: DecisionesFile = { approved: [], rejected: [], permissionRequests: {} }
  try {
    const raw = await fs.readFile(decisionsPath, "utf8")
    const obj = JSON.parse(raw) as Partial<DecisionesFile>
    decisions = {
      approved: Array.isArray(obj.approved) ? obj.approved : [],
      rejected: Array.isArray(obj.rejected) ? obj.rejected : [],
      permissionRequests: obj.permissionRequests ?? {},
    }
  } catch {
    // Archivo nuevo o solo lectura
  }

  const nowIso = new Date().toISOString()

  if (data.action === "approve_proposal" || data.action === "approve_source") {
    decisions.rejected = decisions.rejected.filter((id) => id !== data.id)
    decisions.approved = decisions.approved.filter((item) => item.id !== data.id)
    decisions.approved.push({
      id: data.id,
      ...(data.nombre ? { nombre: data.nombre } : {}),
      ...(data.ats ? { ats: data.ats } : {}),
      ...(data.endpoint ? { endpoint: data.endpoint } : {}),
      ...(data.dominioEmpresa ? { dominioEmpresa: data.dominioEmpresa } : {}),
      estado: "activa",
      approvedAt: nowIso,
    })
  } else if (data.action === "reject_proposal" || data.action === "reject_source") {
    decisions.approved = decisions.approved.filter((item) => item.id !== data.id)
    if (!decisions.rejected.includes(data.id)) {
      decisions.rejected.push(data.id)
    }
  } else if (data.action === "set_permission_date" && data.fecha) {
    decisions.permissionRequests[data.id] = data.fecha
  }

  try {
    await fs.writeFile(decisionsPath, JSON.stringify(decisions, null, 2) + "\n", "utf8")
  } catch {
    // En Vercel el sistema de archivos es de solo lectura; persistimos en Supabase abajo
  }

  const sb = supabaseConfig()
  if (sb && data.action !== "set_permission_date") {
    const isApprove = data.action === "approve_proposal" || data.action === "approve_source"
    try {
      await fetch(`${sb.base}/rest/v1/miapoyo_job_sources?id=eq.${encodeURIComponent(data.id)}`, {
        method: "PATCH",
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          estado: isApprove ? "activa" : "excluida",
          motivo_estado: isApprove ? `Aprobada por ${admin.email}` : `Rechazada por ${admin.email}`,
          updated_at: nowIso,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      })
    } catch {
      // No bloquear si la tabla aun no tiene la fila
    }
  }

  revalidatePath("/panel/fuentes")
  return privateJson({ ok: true, id: data.id, action: data.action })
}
