import "server-only"

import umbrales from "@/data/config/umbrales.json"
import type { CatalogOffer } from "./catalog-model"
import { slugifyCompany } from "./catalog-normalize"
import { normalizeText } from "./match"

export interface CompanySalaryRateMetric {
  available: boolean
  ratePct: number | null
  withSalary: number
  n: number
  minThreshold: number
  periodLabel: string
  statusText: string
}

export interface CompanyMedianDaysOpenMetric {
  available: boolean
  medianDays: number | null
  n: number
  minThreshold: number
  periodLabel: string
  statusText: string
}

export interface CompanyRecurrenceItem {
  title: string
  comuna: string
  count: number
}

export interface CompanyRecurrenceMetric {
  hasRecurrence: boolean
  n: number
  windowDays: number
  minCount: number
  label: string | null
  items: CompanyRecurrenceItem[]
}

export interface CompanyResponseTimeMetric {
  available: boolean
  medianDays: number | null
  respondedCount: number
  total180d: number
  noResponseOver30dRatePct: number | null
  eligibleOver30d: number
  minThreshold: number
  periodLabel: string
  statusText: string
}

export interface CompanyNote {
  comment: string
  updatedAt: string
}

export interface CompanyMeasuredMetrics {
  salaryRate: CompanySalaryRateMetric
  medianDaysOpen: CompanyMedianDaysOpenMetric
  recurrence: CompanyRecurrenceMetric
  responseTime: CompanyResponseTimeMetric
  companyNote: CompanyNote | null
  hasAnyMetricAboveThreshold: boolean
}

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return Math.round(sorted[mid] * 10) / 10
  return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10
}

interface CuratedOfferRow {
  id: string
  title: string
  company: string
  comuna: string | null
  salary: { min?: number; max?: number } | null
  availability: string | null
  date_posted: string
  valid_through: string | null
  updated_at?: string | null
}

interface DirectAppRow {
  created_at: string
  first_status_change_at: string | null
}

interface CompanyNoteRow {
  comment: string
  updated_at: string
}

export async function computeCompanyMetrics(
  companySlug: string,
  companyName: string,
  catalogOffers: CatalogOffer[],
): Promise<CompanyMeasuredMetrics> {
  const minOffersSalary = umbrales.minCompanyOffersForSalaryRate ?? 10
  const minClosedDays = umbrales.minCompanyClosedForDays ?? 10
  const minAppsResponse = umbrales.minCompanyApplicationsForResponse ?? 10
  const recurrenceWindowDays = umbrales.companyRecurrenceWindowDays ?? 90
  const recurrenceMinCount = umbrales.companyRecurrenceMinCount ?? 2

  const nowMs = Date.now()
  const cutoff180Iso = new Date(nowMs - 180 * 86_400_000).toISOString()
  const cutoff180Day = cutoff180Iso.slice(0, 10)
  const cutoff90Day = new Date(nowMs - recurrenceWindowDays * 86_400_000).toISOString().slice(0, 10)
  const todayDay = new Date(nowMs).toISOString().slice(0, 10)

  const db = supabaseAdminConfig()
  let dbOffers: CuratedOfferRow[] = []
  let dbApps: DirectAppRow[] = []
  let companyNote: CompanyNote | null = null

  if (db) {
    const headers = {
      apikey: db.key,
      Authorization: `Bearer ${db.key}`,
      Accept: "application/json",
    }

    const [offersRes, appsRes, noteRes] = await Promise.allSettled([
      fetch(
        `${db.url}/rest/v1/miapoyo_curated_offers?company=ilike.${encodeURIComponent(companyName)}&date_posted=gte.${cutoff180Day}&select=id,title,company,comuna,salary,availability,date_posted,valid_through&limit=500`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      ),
      fetch(
        `${db.url}/rest/v1/miapoyo_direct_applications?company_slug=eq.${encodeURIComponent(companySlug)}&created_at=gte.${encodeURIComponent(cutoff180Iso)}&select=created_at,first_status_change_at&limit=500`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      ),
      fetch(
        `${db.url}/rest/v1/miapoyo_company_notes?company_slug=eq.${encodeURIComponent(companySlug)}&select=comment,updated_at&limit=1`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
      ),
    ])

    if (offersRes.status === "fulfilled" && offersRes.value.ok) {
      const rows = (await offersRes.value.json()) as CuratedOfferRow[]
      if (Array.isArray(rows)) {
        dbOffers = rows.filter((r) => slugifyCompany(r.company) === companySlug)
      }
    }

    if (appsRes.status === "fulfilled" && appsRes.value.ok) {
      const rows = (await appsRes.value.json()) as DirectAppRow[]
      if (Array.isArray(rows)) dbApps = rows
    }

    if (noteRes.status === "fulfilled" && noteRes.value.ok) {
      const rows = (await noteRes.value.json()) as CompanyNoteRow[]
      if (Array.isArray(rows) && rows[0]?.comment) {
        companyNote = { comment: rows[0].comment, updatedAt: rows[0].updated_at }
      }
    }
  }

  // Combinar ofertas de la base de datos y catálogo vigente sin duplicar por id.
  const combinedById = new Map<
    string,
    {
      title: string
      comuna: string
      hasSalary: boolean
      datePosted: string
      validThrough: string | null
      isClosed: boolean
    }
  >()

  for (const row of dbOffers) {
    const isClosed =
      row.availability === "closed" || Boolean(row.valid_through && row.valid_through < todayDay)
    const hasSalary = Boolean(row.salary && (row.salary.min !== undefined || row.salary.max !== undefined))
    combinedById.set(row.id, {
      title: row.title,
      comuna: row.comuna ?? "",
      hasSalary,
      datePosted: row.date_posted,
      validThrough: row.valid_through,
      isClosed,
    })
  }

  for (const offer of catalogOffers) {
    if (offer.datePosted < cutoff180Day) continue
    if (!combinedById.has(offer.id)) {
      const isClosed =
        offer.availability === "closed" || Boolean(offer.validThrough && offer.validThrough < todayDay)
      const hasSalary = Boolean(offer.salary && (offer.salary.min !== undefined || offer.salary.max !== undefined))
      combinedById.set(offer.id, {
        title: offer.title,
        comuna: offer.comuna ?? "",
        hasSalary,
        datePosted: offer.datePosted,
        validThrough: offer.validThrough ?? null,
        isClosed,
      })
    }
  }

  const allOffers180d = Array.from(combinedById.values())

  // 1) Tasa de renta publicada (180 días, min 10 ofertas).
  const salaryN = allOffers180d.length
  const withSalary = allOffers180d.filter((o) => o.hasSalary).length
  const salaryAvailable = salaryN >= minOffersSalary
  const salaryRate: CompanySalaryRateMetric = {
    available: salaryAvailable,
    ratePct: salaryAvailable ? Math.round((withSalary / salaryN) * 100) : null,
    withSalary,
    n: salaryN,
    minThreshold: minOffersSalary,
    periodLabel: "Últimos 180 días",
    statusText: salaryAvailable ? `${Math.round((withSalary / salaryN) * 100)}%` : "sin datos suficientes",
  }

  // 2) Mediana de días abiertos (ofertas cerradas, min 10).
  const closedDays: number[] = []
  for (const o of allOffers180d) {
    if (!o.isClosed) continue
    const startMs = Date.parse(o.datePosted)
    const endMs = o.validThrough ? Date.parse(o.validThrough) : nowMs
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      closedDays.push(Math.round((endMs - startMs) / 86_400_000))
    }
  }
  const closedN = closedDays.length
  const closedAvailable = closedN >= minClosedDays
  const medDays = closedAvailable ? median(closedDays) : null
  const medianDaysOpen: CompanyMedianDaysOpenMetric = {
    available: closedAvailable,
    medianDays: medDays,
    n: closedN,
    minThreshold: minClosedDays,
    periodLabel: "Avisos cerrados (180 días)",
    statusText: closedAvailable && medDays !== null ? `${medDays} días` : "sin datos suficientes",
  }

  // 3) Recurrencia (mismo título normalizado + comuna >= 2 veces en 90 días).
  const offers90d = allOffers180d.filter((o) => o.datePosted >= cutoff90Day)
  const recGroups = new Map<string, { title: string; comuna: string; count: number }>()
  for (const o of offers90d) {
    const normTitle = normalizeText(o.title)
    const normComuna = normalizeText(o.comuna || "sin-comuna")
    const key = `${normTitle}::${normComuna}`
    const existing = recGroups.get(key)
    if (existing) {
      existing.count += 1
    } else {
      recGroups.set(key, { title: o.title, comuna: o.comuna || "Sin comuna especificada", count: 1 })
    }
  }
  const recurrentItems = Array.from(recGroups.values()).filter((g) => g.count >= recurrenceMinCount)
  const recurrence: CompanyRecurrenceMetric = {
    hasRecurrence: recurrentItems.length > 0,
    n: offers90d.length,
    windowDays: recurrenceWindowDays,
    minCount: recurrenceMinCount,
    label:
      recurrentItems.length > 0
        ? "Aviso recurrente: puede indicar alta rotación o búsqueda permanente"
        : null,
    items: recurrentItems,
  }

  // 4) Tiempo de respuesta medido (postulaciones directas en 180 días, min 10 respondidas).
  const responseDays: number[] = []
  let eligibleOver30d = 0
  let noResponseOver30d = 0
  const thirtyDaysAgoMs = nowMs - 30 * 86_400_000

  for (const app of dbApps) {
    const createdMs = Date.parse(app.created_at)
    if (!Number.isFinite(createdMs)) continue

    if (app.first_status_change_at) {
      const changedMs = Date.parse(app.first_status_change_at)
      if (Number.isFinite(changedMs) && changedMs >= createdMs) {
        responseDays.push(Math.round(((changedMs - createdMs) / 86_400_000) * 10) / 10)
      }
    }

    if (createdMs <= thirtyDaysAgoMs) {
      eligibleOver30d += 1
      if (!app.first_status_change_at) noResponseOver30d += 1
    }
  }

  const respondedCount = responseDays.length
  const responseAvailable = respondedCount >= minAppsResponse
  const medResponse = responseAvailable ? median(responseDays) : null
  const noResponseRate =
    eligibleOver30d >= minAppsResponse ? Math.round((noResponseOver30d / eligibleOver30d) * 100) : null

  const responseTime: CompanyResponseTimeMetric = {
    available: responseAvailable,
    medianDays: medResponse,
    respondedCount,
    total180d: dbApps.length,
    noResponseOver30dRatePct: noResponseRate,
    eligibleOver30d,
    minThreshold: minAppsResponse,
    periodLabel: "Postulaciones directas (180 días)",
    statusText: responseAvailable && medResponse !== null ? `${medResponse} días` : "sin datos suficientes",
  }

  const hasAnyMetricAboveThreshold =
    salaryRate.available || medianDaysOpen.available || responseTime.available || recurrence.n >= minOffersSalary

  return {
    salaryRate,
    medianDaysOpen,
    recurrence,
    responseTime,
    companyNote,
    hasAnyMetricAboveThreshold,
  }
}
