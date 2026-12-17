import "server-only"

import { parse as parseCsvSync } from "csv-parse/sync"
import { revalidatePath } from "next/cache"
import { normalizeText } from "@/lib/jobs/match"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"
import { recordAuditLog } from "./audit"
import { recordEmployerEvent } from "./events"
import { hasDangerousFormulaPrefix, toSafeCsv } from "./formula-safe"
import { validateDirectOfferPayload } from "./offer-validation"
import { getEmployerConfigLimits, getSupabaseAdminConfig, type EmployerRecord } from "./store"
import { buildTemplateXlsxBuffer, parseXlsxBufferSafe } from "./xlsx-ooxml"

export const TEMPLATE_HEADERS = [
  "referencia_externa",
  "titulo",
  "descripcion",
  "comuna",
  "region",
  "modalidad",
  "jornada",
  "contrato",
  "sueldo_min",
  "sueldo_max",
  "base_sueldo",
  "mostrar_sueldo",
  "modo_postulacion",
  "url_postulacion",
] as const

export type CanonicalBulkField = (typeof TEMPLATE_HEADERS)[number]

const HEADER_SYNONYMS: Record<CanonicalBulkField, string[]> = {
  referencia_externa: ["referencia_externa", "external_ref", "codigo", "id_externo", "ref", "id"],
  titulo: ["titulo", "cargo", "puesto", "nombre_cargo", "title", "vacante", "posicion"],
  descripcion: ["descripcion", "detalle", "requisitos", "description", "funciones", "perfil"],
  comuna: ["comuna", "ciudad", "municipio", "localidad", "city"],
  region: ["region", "región", "estado", "provincia"],
  modalidad: ["modalidad", "modality", "trabajo", "formato"],
  jornada: ["jornada", "horario", "schedule", "tipo_jornada"],
  contrato: ["contrato", "tipo_contrato", "contract"],
  sueldo_min: ["sueldo_min", "salario_min", "renta_min", "min_salary", "sueldo_minimo"],
  sueldo_max: ["sueldo_max", "salario_max", "renta_max", "max_salary", "sueldo_maximo"],
  base_sueldo: ["base_sueldo", "liquido_bruto", "basis"],
  mostrar_sueldo: ["mostrar_sueldo", "publicar_sueldo", "show_salary"],
  modo_postulacion: ["modo_postulacion", "apply_mode", "tipo_postulacion"],
  url_postulacion: ["url_postulacion", "apply_url", "enlace", "link", "url"],
}

const FORBIDDEN_PII_HEADERS = [
  "rut_candidato",
  "rut_postulante",
  "cv_postulante",
  "candidato",
  "postulante",
  "telefono_postulante",
  "correo_postulante",
  "fecha_nacimiento",
  "estado_civil",
]

export const EXAMPLE_BULK_ROWS: string[][] = [
  [
    "EXT-2026-01",
    "Ejecutivo de Atención al Cliente",
    "Atender consultas de clientes por teléfono y correo, registrar solicitudes en CRM y dar seguimiento a casos resueltos. Requisitos: enseñanza media completa y 1 año de experiencia.",
    "Providencia",
    "metropolitana",
    "presencial",
    "completa",
    "indefinido",
    "680000",
    "780000",
    "liquido",
    "si",
    "internal",
    "",
  ],
  [
    "EXT-2026-02",
    "Analista de Datos Jr",
    "Construir reportes semanales en SQL y Power BI para el equipo comercial, limpiar bases de datos y documentar métricas clave del negocio.",
    "Las Condes",
    "metropolitana",
    "hibrido",
    "completa",
    "indefinido",
    "1100000",
    "1350000",
    "liquido",
    "si",
    "external",
    "https://miempresa.cl/carreras/analista-datos",
  ],
]

export const TEMPLATE_INSTRUCTIONS_ROWS: string[][] = [
  ["Campo", "Obligatorio", "Valores permitidos / Formato"],
  ["referencia_externa", "No", "Código interno de tu empresa para actualizar sin duplicar (ej. EXT-01)."],
  ["titulo", "Sí", "Nombre claro del cargo (mínimo 4 caracteres)."],
  ["descripcion", "Sí", "Texto claro >= 40 caracteres. Sin RUT de personas ni correos personales."],
  ["comuna", "Condicional", "Comuna de Chile (obligatoria si modalidad es presencial o híbrido)."],
  ["region", "No", "Nombre o slug de región (se infiere automáticamente desde la comuna)."],
  ["modalidad", "No", "presencial | hibrido | remoto (por defecto: presencial)."],
  ["jornada", "No", "completa | parcial | turnos | practica (por defecto: completa)."],
  ["contrato", "No", "indefinido | plazo-fijo | honorarios | proyecto | practica."],
  ["sueldo_min / sueldo_max", "No", "Montos enteros en CLP mensual (sueldo_min <= sueldo_max)."],
  ["base_sueldo", "No", "liquido | bruto (por defecto: liquido)."],
  ["mostrar_sueldo", "No", "si | no (por defecto: si)."],
  ["modo_postulacion", "No", "internal (en MiApoyo) | external (tu sitio HTTPS)."],
  ["url_postulacion", "Si es external", "URL HTTPS directa de tu empresa. No se permiten acortadores."],
]

export function buildTemplateCsvBuffer(): Buffer {
  const csv = toSafeCsv([...TEMPLATE_HEADERS], EXAMPLE_BULK_ROWS)
  return Buffer.from(csv, "utf8")
}

export async function buildTemplateXlsx(): Promise<Buffer> {
  return buildTemplateXlsxBuffer({
    headers: [...TEMPLATE_HEADERS],
    exampleRows: EXAMPLE_BULK_ROWS,
    instructionsRows: TEMPLATE_INSTRUCTIONS_ROWS,
  })
}

export function parseCsvBufferSafe(buffer: Buffer): { headers: string[]; rows: string[][] } {
  let text = buffer.toString("utf8")
  if (text.includes("\uFFFD")) {
    text = buffer.toString("latin1")
  }
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1)
  }

  const firstLine = text.split(/\r?\n/, 1)[0] ?? ""
  const semiCount = (firstLine.match(/;/g) ?? []).length
  const commaCount = (firstLine.match(/,/g) ?? []).length
  const delimiter = semiCount > commaCount ? ";" : ","

  const records = parseCsvSync(text, {
    delimiter,
    relax_column_count: true,
    skip_empty_lines: true,
    trim: true,
  }) as string[][]

  if (!Array.isArray(records) || records.length === 0) {
    throw new Error("El archivo CSV está vacío.")
  }

  for (const row of records) {
    for (const cell of row) {
      if (hasDangerousFormulaPrefix(cell)) {
        throw new Error(`Celda rechazada por prefijo de fórmula peligroso (${String(cell).slice(0, 12)}).`)
      }
    }
  }

  return {
    headers: records[0].map((h) => String(h ?? "").trim()),
    rows: records.slice(1).map((r) => r.map((c) => String(c ?? "").trim())),
  }
}

export function autoMapBulkHeaders(
  headers: string[],
  customMapping?: Record<string, string>,
): { mapping: Record<string, CanonicalBulkField>; rejectedPiiHeader?: string } {
  const mapping: Record<string, CanonicalBulkField> = {}

  for (const rawHeader of headers) {
    const norm = normalizeText(rawHeader).replace(/\s+/g, "_")
    if (FORBIDDEN_PII_HEADERS.some((f) => norm.includes(f))) {
      return { mapping, rejectedPiiHeader: rawHeader }
    }
    if (customMapping && customMapping[rawHeader]) {
      const target = customMapping[rawHeader] as CanonicalBulkField
      if ((TEMPLATE_HEADERS as readonly string[]).includes(target)) {
        mapping[rawHeader] = target
        continue
      }
    }
    for (const [canonical, aliases] of Object.entries(HEADER_SYNONYMS) as Array<[CanonicalBulkField, string[]]>) {
      if (aliases.some((a) => normalizeText(a).replace(/\s+/g, "_") === norm)) {
        mapping[rawHeader] = canonical
        break
      }
    }
  }

  return { mapping }
}

export interface BulkRowResult {
  rowNumber: number
  status: "valid" | "invalid" | "duplicate"
  externalRef: string | null
  title: string
  error?: string
  duplicateReason?: string
  normalized?: ReturnType<typeof validateDirectOfferPayload>["data"] & {
    externalRef: string | null
    showSalary: boolean
  }
}

function parseBoolSiNo(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback
  const n = normalizeText(raw)
  if (["no", "false", "0", "n"].includes(n)) return false
  if (["si", "yes", "true", "1", "s"].includes(n)) return true
  return fallback
}

function parseIntOrNull(raw: string | undefined): number | null {
  if (!raw) return null
  const digits = raw.replace(/[^\d]/g, "")
  if (!digits) return null
  const num = Number.parseInt(digits, 10)
  return Number.isFinite(num) ? num : null
}

export async function processBulkImportUpload(params: {
  employer: EmployerRecord
  actorEmail: string
  fileName: string
  buffer: Buffer
  customMapping?: Record<string, string>
}): Promise<{
  ok: boolean
  message?: string
  batchId?: string
  summary?: {
    totalRows: number
    validRows: number
    invalidRows: number
    duplicateRows: number
  }
  rows?: BulkRowResult[]
  reportCsv?: string
}> {
  const lower = params.fileName.toLowerCase()
  if (lower.endsWith(".xlsm") || lower.endsWith(".xls")) {
    return {
      ok: false,
      message: "Por seguridad no se aceptan archivos .xlsm ni .xls antiguos. Usa .xlsx o .csv.",
    }
  }

  let parsed: { headers: string[]; rows: string[][] }
  try {
    parsed = lower.endsWith(".xlsx")
      ? await parseXlsxBufferSafe(params.buffer)
      : parseCsvBufferSafe(params.buffer)
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "No pudimos leer el archivo." }
  }

  const { mapping, rejectedPiiHeader } = autoMapBulkHeaders(parsed.headers, params.customMapping)
  if (rejectedPiiHeader) {
    return {
      ok: false,
      message: `La columna «${rejectedPiiHeader}» sugiere datos personales de postulantes y fue rechazada.`,
    }
  }

  const db = getSupabaseAdminConfig()
  const existingFingerprints = new Set<string>()
  const existingRefs = new Set<string>()

  if (db) {
    const exRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(params.employer.id)}&select=external_ref,dedup_fingerprint&availability=eq.active&limit=500`,
      {
        headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    ).catch(() => null)
    if (exRes && exRes.ok) {
      const exRows = (await exRes.json()) as Array<{ external_ref: string | null; dedup_fingerprint: string | null }>
      for (const r of exRows) {
        if (r.external_ref) existingRefs.add(r.external_ref.trim().toLowerCase())
        if (r.dedup_fingerprint) existingFingerprints.add(r.dedup_fingerprint)
      }
    }
  }

  const seenInFileFingerprints = new Set<string>()
  const seenInFileRefs = new Set<string>()
  const results: BulkRowResult[] = []

  for (let i = 0; i < parsed.rows.length; i++) {
    const rawRow = parsed.rows[i]
    const rowObj: Partial<Record<CanonicalBulkField, string>> = {}
    parsed.headers.forEach((h, idx) => {
      const target = mapping[h]
      if (target) rowObj[target] = (rawRow[idx] ?? "").trim()
    })

    const externalRef = rowObj.referencia_externa?.trim() || null
    const rawTitle = rowObj.titulo?.trim() || ""

    const validation = validateDirectOfferPayload({
      title: rawTitle,
      company: params.employer.name,
      description: rowObj.descripcion ?? "",
      comuna: rowObj.comuna,
      regionSlug: rowObj.region,
      modality: rowObj.modalidad,
      schedule: rowObj.jornada,
      contract: rowObj.contrato,
      salaryMin: parseIntOrNull(rowObj.sueldo_min),
      salaryMax: parseIntOrNull(rowObj.sueldo_max),
      salaryBasis: rowObj.base_sueldo === "bruto" ? "bruto" : "liquido",
      applyMode: rowObj.modo_postulacion === "external" ? "external" : "internal",
      applyUrl: rowObj.url_postulacion,
      employerRut: params.employer.rut,
      emailDomain: params.employer.primary_domain,
      website: params.employer.website,
    })

    if (!validation.ok) {
      results.push({
        rowNumber: i + 2,
        status: "invalid",
        externalRef,
        title: rawTitle,
        error: validation.message,
      })
      continue
    }

    const d = validation.data
    const refLower = externalRef?.toLowerCase() ?? null

    let duplicateReason: string | undefined
    if (refLower && seenInFileRefs.has(refLower)) {
      duplicateReason = "referencia_externa repetida dentro del archivo"
    } else if (seenInFileFingerprints.has(d.dedupFingerprint)) {
      duplicateReason = "aviso repetido dentro del archivo (título/comuna)"
    } else if (refLower && existingRefs.has(refLower)) {
      duplicateReason = "ya existe un aviso activo con esa referencia_externa"
    } else if (existingFingerprints.has(d.dedupFingerprint)) {
      duplicateReason = "ya existe un aviso activo similar en tu empresa"
    }

    if (refLower) seenInFileRefs.add(refLower)
    seenInFileFingerprints.add(d.dedupFingerprint)

    if (duplicateReason) {
      results.push({
        rowNumber: i + 2,
        status: "duplicate",
        externalRef,
        title: d.title,
        duplicateReason,
      })
      continue
    }

    results.push({
      rowNumber: i + 2,
      status: "valid",
      externalRef,
      title: d.title,
      normalized: {
        ...d,
        externalRef,
        showSalary: parseBoolSiNo(rowObj.mostrar_sueldo, true),
      },
    })
  }

  const validRows = results.filter((r) => r.status === "valid").length
  const invalidRows = results.filter((r) => r.status === "invalid").length
  const duplicateRows = results.filter((r) => r.status === "duplicate").length

  let batchId: string | undefined
  if (db) {
    const batchRes = await fetch(`${db.url}/rest/v1/miapoyo_import_batches`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        employer_id: params.employer.id,
        uploaded_by_email: params.actorEmail,
        file_name: params.fileName.slice(0, 180),
        file_format: lower.endsWith(".xlsx") ? "xlsx" : "csv",
        total_rows: results.length,
        created_count: validRows,
        error_count: invalidRows,
        skipped_count: duplicateRows,
        status: "draft",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => null)

    if (batchRes && batchRes.ok) {
      const created = (await batchRes.json()) as Array<{ id: string }>
      batchId = created[0]?.id
    }

    if (batchId) {
      const limits = getEmployerConfigLimits()
      const today = new Date().toISOString().slice(0, 10)
      const validThrough = new Date(Date.now() + limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10)

      const validItems = results.filter((r) => r.status === "valid" && r.normalized)
      if (validItems.length > 0) {
        const offerRows = validItems.map((item, idx) => {
          const d = item.normalized!
          const id = `bulk_${batchId!.slice(0, 8)}_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`
          return {
            id,
            employer_id: params.employer.id,
            import_batch_id: batchId,
            source_id: "publicacion-directa",
            source_name: params.employer.name,
            title: d.title,
            company: params.employer.name,
            region_slug: d.regionSlug,
            comuna: d.comuna,
            modality: d.modality,
            schedule: d.schedule,
            contract: d.contract,
            salary: d.salary,
            show_salary: d.showSalary,
            apply_mode: d.applyMode,
            external_ref: d.externalRef,
            dedup_fingerprint: d.dedupFingerprint,
            cargo_slug: d.cargoSlug,
            ciuo_code: d.ciuoCode,
            description: d.description,
            url: d.applyMode === "external" && d.applyUrl ? d.applyUrl : `${siteConfig.url}/empleos/aviso/${id}`,
            date_posted: today,
            valid_through: validThrough,
            availability: "closed",
            workflow_status: "draft",
            moderation_status: "pending_review",
            employer_rut: params.employer.rut,
            employer_email_domain: params.employer.primary_domain,
            employer_website: params.employer.website,
            corporate_domain_match: Boolean(params.employer.primary_domain),
            rut_valid: Boolean(params.employer.rut),
          }
        })

        await fetch(`${db.url}/rest/v1/miapoyo_curated_offers`, {
          method: "POST",
          headers: {
            apikey: db.key,
            Authorization: `Bearer ${db.key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(offerRows),
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        }).catch(() => undefined)
      }

      await recordAuditLog({
        employerId: params.employer.id,
        actorEmail: params.actorEmail,
        action: "bulk_upload_staged",
        targetType: "import_batch",
        targetId: batchId,
        metadata: { fileName: params.fileName, totalRows: results.length, validRows, invalidRows, duplicateRows },
      })
    }
  }

  const reportCsv = toSafeCsv(
    ["Fila", "Estado", "Referencia", "Cargo", "Observacion"],
    results.map((r) => [r.rowNumber, r.status, r.externalRef ?? "", r.title, r.error ?? r.duplicateReason ?? "OK"]),
  )

  return {
    ok: true,
    batchId,
    summary: { totalRows: results.length, validRows, invalidRows, duplicateRows },
    rows: results,
    reportCsv,
  }
}

export async function publishImportBatch(params: {
  employer: EmployerRecord
  actorEmail: string
  batchId: string
  offerIds?: string[]
}): Promise<{ ok: boolean; publishedCount: number; message: string }> {
  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, publishedCount: 0, message: "Base de datos no configurada." }

  const canAutoApprove =
    (params.employer.status === "verified" || params.employer.status === "trusted" || params.employer.trust_tier === "trusted")

  const targetFilter =
    params.offerIds && params.offerIds.length > 0
      ? `import_batch_id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}&id=in.(${params.offerIds.map((i) => `"${i}"`).join(",")})`
      : `import_batch_id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}`

  const patchRes = await fetch(`${db.url}/rest/v1/miapoyo_curated_offers?${targetFilter}`, {
    method: "PATCH",
    headers: {
      apikey: db.key,
      Authorization: `Bearer ${db.key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      workflow_status: canAutoApprove ? "published" : "pending_review",
      moderation_status: canAutoApprove ? "approved" : "pending_review",
      availability: canAutoApprove ? "active" : "closed",
      ...(canAutoApprove ? { verified_employer: true } : {}),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })

  const updated = patchRes.ok ? ((await patchRes.json()) as Array<{ id: string }>) : []

  await fetch(
    `${db.url}/rest/v1/miapoyo_import_batches?id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "published" }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => undefined)

  clearCatalogCache()
  revalidatePath("/empleos")

  if (canAutoApprove && updated.length > 0) {
    for (const row of updated.slice(0, 100)) {
      await notifyGoogleIndexing(canonicalOfferUrl(row.id, siteConfig.url), "URL_UPDATED").catch(() => undefined)
    }
  }

  await recordEmployerEvent({
    employerId: params.employer.id,
    eventName: "employer_bulk_upload",
    mode: canAutoApprove ? "auto" : "manual",
    metadata: { count: updated.length },
  })

  await recordAuditLog({
    employerId: params.employer.id,
    actorEmail: params.actorEmail,
    action: "bulk_upload_published",
    targetType: "import_batch",
    targetId: params.batchId,
    metadata: { publishedCount: updated.length, autoApproved: canAutoApprove },
  })

  return {
    ok: true,
    publishedCount: updated.length,
    message: canAutoApprove
      ? `Se publicaron ${updated.length} avisos del lote.`
      : `Se enviaron ${updated.length} avisos del lote a moderación.`,
  }
}

export async function undoImportBatch(params: {
  employer: EmployerRecord
  actorEmail: string
  batchId: string
}): Promise<{ ok: boolean; message: string }> {
  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, message: "Base de datos no configurada." }

  const batchRes = await fetch(
    `${db.url}/rest/v1/miapoyo_import_batches?id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}&select=id,status,created_at&limit=1`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)
  const batch = batchRes && batchRes.ok ? ((await batchRes.json()) as Array<{ id: string; status: string; created_at: string }>)[0] : null
  if (!batch) return { ok: false, message: "Lote no encontrado." }
  if (batch.status === "undone") return { ok: false, message: "Este lote ya fue deshecho." }

  const ageHours = (Date.now() - Date.parse(batch.created_at)) / 3_600_000
  if (!Number.isFinite(ageHours) || ageHours > 24) {
    return { ok: false, message: "La ventana de 24 horas para deshacer este lote ya expiró." }
  }

  const liveRes = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?import_batch_id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}&availability=eq.active&verified_employer=eq.true&select=id`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)
  const liveRows = liveRes && liveRes.ok ? ((await liveRes.json()) as Array<{ id: string }>) : []

  await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?import_batch_id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ workflow_status: "closed", availability: "closed" }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    },
  )

  for (const row of liveRows.slice(0, 100)) {
    await notifyGoogleIndexing(canonicalOfferUrl(row.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
  }

  await fetch(
    `${db.url}/rest/v1/miapoyo_import_batches?id=eq.${encodeURIComponent(params.batchId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "undone", undone_at: new Date().toISOString() }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  clearCatalogCache()
  revalidatePath("/empleos")

  await recordAuditLog({
    employerId: params.employer.id,
    actorEmail: params.actorEmail,
    action: "bulk_upload_undone",
    targetType: "import_batch",
    targetId: params.batchId,
  })

  return { ok: true, message: "Lote deshecho: todos sus avisos quedaron cerrados." }
}
