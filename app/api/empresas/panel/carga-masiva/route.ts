import { acceptsMutation, privateJson } from "@/lib/account/server"
import { processBulkImportUpload } from "@/lib/empresas/bulk-import"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export async function GET() {
  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para consultar tus cargas masivas." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "bulk_import")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_import_batches?employer_id=eq.${encodeURIComponent(check.employer.id)}&select=id,file_name,file_format,total_rows,created_count,updated_count,skipped_count,error_count,warning_count,status,undone_at,created_at&order=created_at.desc&limit=30`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)

  const batches = res && res.ok ? await res.json() : []
  return privateJson({ ok: true, batches })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para subir avisos en lote." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "bulk_import")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  if (check.employer.status === "suspended") {
    return privateJson({ message: "Tu empresa está suspendida y no puede cargar avisos." }, 403)
  }

  const form = await request.formData().catch(() => null)
  if (!form) {
    return privateJson({ message: "Adjunta un archivo .xlsx o .csv en multipart/form-data." }, 400)
  }

  const file = form.get("file")
  if (!(file instanceof File)) {
    return privateJson({ message: "Falta el campo 'file' con tu planilla .xlsx o .csv." }, 400)
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return privateJson({ message: "El archivo debe pesar entre 1 byte y 4 MB." }, 400)
  }

  let customMapping: Record<string, string> | undefined
  const rawMap = form.get("mapping")
  if (typeof rawMap === "string" && rawMap.trim()) {
    try {
      customMapping = JSON.parse(rawMap) as Record<string, string>
    } catch {
      customMapping = undefined
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const result = await processBulkImportUpload({
    employer: check.employer,
    actorEmail: session.email,
    fileName: file.name,
    buffer,
    customMapping,
  })

  if (!result.ok) {
    return privateJson({ message: result.message ?? "No pudimos procesar la planilla." }, 400)
  }

  return privateJson({
    ok: true,
    batchId: result.batchId,
    summary: result.summary,
    rows: result.rows,
    reportCsv: result.reportCsv,
  })
}
