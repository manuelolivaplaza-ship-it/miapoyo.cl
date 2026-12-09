import { privateJson } from "@/lib/account/server"
import {
  getEmployerSession,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { isTalentSearchEnabled, searchConsentingTalent } from "@/lib/empresas/talent"

export async function GET(request: Request) {
  if (!isTalentSearchEnabled()) {
    return privateJson({ message: "La búsqueda de talento está desactivada temporalmente." }, 503)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para buscar talento." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "search_talent")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const url = new URL(request.url)
  const offerId = url.searchParams.get("offerId")?.trim() || null
  const regionSlug = url.searchParams.get("region")?.trim() || null
  const comuna = url.searchParams.get("comuna")?.trim() || null
  const modality = url.searchParams.get("modality")?.trim() || null
  const skill = url.searchParams.get("skill")?.trim() || null
  const minYearsRaw = Number(url.searchParams.get("minYears") ?? "")
  const minYears = Number.isFinite(minYearsRaw) && minYearsRaw > 0 ? minYearsRaw : null
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1)
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") ?? 12) || 12))

  const result = await searchConsentingTalent({
    employer: check.employer,
    actorEmail: session.email,
    offerId,
    regionSlug,
    comuna,
    modality,
    skill,
    minYears,
    page,
    limit,
  })

  if (!result.ok) {
    return privateJson({ message: result.message ?? "No pudimos consultar perfiles de talento." }, 403)
  }

  return privateJson({
    ok: true,
    items: result.items,
    total: result.total,
    page: result.page,
    dailyViewsRemaining: result.dailyViewsRemaining,
  })
}
