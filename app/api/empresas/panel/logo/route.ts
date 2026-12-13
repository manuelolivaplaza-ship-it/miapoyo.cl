import crypto from "node:crypto"
import { revalidatePath, revalidateTag } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { recordAuditLog } from "@/lib/empresas/audit"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { isOwnLogoUrl } from "@/lib/jobs/company-logo"
import { MAX_LOGO_SOURCE_BYTES, normalizeLogoBuffer } from "@/lib/jobs/logo-processor"

function invalidateLogoCaches(slug: string) {
  clearCatalogCache()
  revalidateTag("jobs-catalog", "max")
  revalidatePath("/empleos")
  revalidatePath("/empresas")
  revalidatePath(`/empresas/${slug}`)
}

function getStorageClient(db: { url: string; key: string }) {
  return createClient(db.url, db.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Sesión expirada. Inicia sesión nuevamente." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "manage_company")
  if (!perm.ok) {
    return privateJson({ message: perm.message }, perm.status)
  }

  const { employer } = perm
  if (employer.status !== "verified" && employer.status !== "trusted") {
    return privateJson(
      { message: "Solo las empresas verificadas pueden subir un logo propio." },
      403,
    )
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return privateJson({ message: "Envía el archivo mediante multipart/form-data." }, 400)
  }

  const file = formData.get("file")
  if (!(file instanceof File)) {
    return privateJson({ message: "Selecciona una imagen PNG, JPG, SVG o WebP." }, 400)
  }
  if (file.size <= 0 || file.size > MAX_LOGO_SOURCE_BYTES) {
    return privateJson({ message: "El archivo debe pesar como máximo 2 MB." }, 400)
  }

  const buf = Buffer.from(await file.arrayBuffer())
  const normalized = await normalizeLogoBuffer(buf, {
    allowedFormats: ["png", "jpeg", "webp", "svg"],
    minSize: 32,
    rejectInvisibleWhiteOnTransparent: false,
  })
  if (!normalized.ok) {
    return privateJson({ message: normalized.reason }, 400)
  }

  const supabase = getStorageClient(db)
  const hash8 = crypto.createHash("sha256").update(normalized.webp192).digest("hex").slice(0, 8)
  const path96 = `employers/${employer.slug}-${hash8}-96.webp`
  const path192 = `employers/${employer.slug}-${hash8}-192.webp`

  const [up96, up192] = await Promise.all([
    supabase.storage.from("company-logos").upload(path96, normalized.webp96, {
      contentType: "image/webp",
      cacheControl: "2592000",
      upsert: true,
    }),
    supabase.storage.from("company-logos").upload(path192, normalized.webp192, {
      contentType: "image/webp",
      cacheControl: "2592000",
      upsert: true,
    }),
  ])

  if (up96.error || up192.error) {
    return privateJson(
      { message: "El almacenamiento de logos no está disponible aún en este entorno." },
      503,
    )
  }

  const url96 = supabase.storage.from("company-logos").getPublicUrl(path96).data.publicUrl
  const url192 = supabase.storage.from("company-logos").getPublicUrl(path192).data.publicUrl
  if (!isOwnLogoUrl(url96) || !isOwnLogoUrl(url192)) {
    return privateJson({ message: "URL de almacenamiento inválida." }, 500)
  }

  const nowIso = new Date().toISOString()
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  }

  const patchEmp = await fetch(
    `${db.url}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(employer.id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        logo_url: url96,
        logo_url_192: url192,
        logo_updated_at: nowIso,
        updated_at: nowIso,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  if (!patchEmp.ok) {
    return privateJson(
      { message: "Falta aplicar la migración de logos en la base de datos." },
      503,
    )
  }

  await fetch(`${db.url}/rest/v1/miapoyo_company_logos?on_conflict=company_slug`, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      company_slug: employer.slug,
      company_name: employer.name,
      logo_url_96: url96,
      logo_url_192: url192,
      source: "panel",
      domain: employer.primary_domain,
      excluded: false,
      excluded_at: null,
      fetched_at: nowIso,
      updated_at: nowIso,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  }).catch(() => undefined)

  await recordAuditLog({
    employerId: employer.id,
    actorEmail: session.email,
    action: "employer_logo_uploaded",
    targetType: "employer",
    targetId: employer.id,
    ip: request.headers.get("x-forwarded-for"),
    metadata: { bytes96: normalized.bytes96, bytes192: normalized.bytes192, format: normalized.format },
  })

  invalidateLogoCaches(employer.slug)
  return privateJson({ ok: true, logoUrl: url96, logoUrl192: url192, message: "Logo actualizado." })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Sesión expirada. Inicia sesión nuevamente." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "manage_company")
  if (!perm.ok) {
    return privateJson({ message: perm.message }, perm.status)
  }

  const { employer } = perm
  if (employer.status !== "verified" && employer.status !== "trusted") {
    return privateJson({ message: "Solo empresas verificadas pueden administrar su logo." }, 403)
  }

  const nowIso = new Date().toISOString()
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  }

  const patchEmp = await fetch(
    `${db.url}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(employer.id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        logo_url: null,
        logo_url_192: null,
        logo_updated_at: null,
        updated_at: nowIso,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  if (!patchEmp.ok) {
    return privateJson({ message: "No pudimos retirar el logo en este momento." }, 503)
  }

  // Eliminar override 'panel' en miapoyo_company_logos para volver a fuente automática o monograma
  await fetch(
    `${db.url}/rest/v1/miapoyo_company_logos?company_slug=eq.${encodeURIComponent(employer.slug)}&source=eq.panel`,
    {
      method: "DELETE",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => undefined)

  // Borrado best-effort de archivos previos en Storage
  try {
    const supabase = getStorageClient(db)
    const toDelete: string[] = []
    for (const u of [employer.logo_url, employer.logo_url_192]) {
      if (u && u.includes("/storage/v1/object/public/company-logos/")) {
        const key = u.split("/storage/v1/object/public/company-logos/")[1]
        if (key) toDelete.push(key)
      }
    }
    if (toDelete.length > 0) {
      await supabase.storage.from("company-logos").remove(toDelete)
    }
  } catch {
    // best-effort
  }

  await recordAuditLog({
    employerId: employer.id,
    actorEmail: session.email,
    action: "employer_logo_removed",
    targetType: "employer",
    targetId: employer.id,
    ip: request.headers.get("x-forwarded-for"),
  })

  invalidateLogoCaches(employer.slug)
  return privateJson({ ok: true, message: "Logo retirado. Se usará el respaldo automático o monograma." })
}
