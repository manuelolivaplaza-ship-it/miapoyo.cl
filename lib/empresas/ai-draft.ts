import "server-only"

import { z } from "zod"
import { completeStructuredWithUsage, type AiUsageMetadata } from "@/lib/ai/client"
import { checkDescriptionPrivacyAndSafety, resolveComunaAndRegion } from "@/lib/empresas/offer-validation"
import { contracts, modalities, schedules, type ScamFlag } from "@/lib/jobs/catalog-model"
import { plainText } from "@/lib/jobs/catalog-normalize"
import { evaluateOfferScamRisk } from "@/lib/jobs/scam-filter"

export const aiDraftSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().min(10).max(5000),
  skills: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  modality: z.enum(modalities).catch("presencial"),
  schedule: z.enum(schedules).catch("completa"),
  contract: z.enum(contracts).catch("indefinido"),
  regionSlug: z.string().trim().max(80).nullable().optional().catch(null),
  comuna: z.string().trim().max(140).nullable().optional().catch(null),
  salaryMin: z.number().int().min(100_000).max(50_000_000).nullable().optional().catch(null),
  salaryMax: z.number().int().min(100_000).max(50_000_000).nullable().optional().catch(null),
  weeklyHours: z.number().int().min(1).max(60).nullable().optional().catch(null),
})

export type AiOfferDraft = z.infer<typeof aiDraftSchema>

const SCHEMA_HINT = `{
  "title": "string (cargo limpio, máx 180 chars)",
  "description": "string (descripción clara en español chileno: funciones, requisitos y beneficios si constan, sin datos personales ni correos privados, máx 5000 chars)",
  "skills": ["string (hasta 12 habilidades clave)"],
  "modality": "presencial | hibrido | remoto",
  "schedule": "completa | parcial | turnos | 4x3 | 7x7 | practica",
  "contract": "indefinido | plazo-fijo | obra | honorarios | practica | contrato | freelance | temporal",
  "regionSlug": "string | null (ej: metropolitana, valparaiso, biobio)",
  "comuna": "string | null (ej: Santiago, Providencia, Concepción)",
  "salaryMin": "number | null (CLP mensual líquido si se menciona, entero)",
  "salaryMax": "number | null (CLP mensual líquido si se menciona, entero)",
  "weeklyHours": "number | null (horas semanales entre 1 y 60 si se menciona)"
}`

const SYSTEM_PROMPT = `Eres un asistente para redactar avisos de empleo en Chile para la plataforma MiApoyo.cl.
Tu tarea es estructurar un borrador de oferta laboral a partir del texto o documento entregado por el empleador.
Reglas estrictas:
- Usa únicamente información presente en el texto del empleador; no inventes sueldos, beneficios ni requisitos que no aparezcan.
- Redacta en español claro, directo y profesional (sin lenguaje discriminatorio por edad, género, nacionalidad o estado civil).
- Elimina de la descripción cualquier RUT de persona natural, teléfono personal o correo personal (gmail, hotmail, etc.).
- Si el sueldo está en otro formato o rango aproximado, conviértelo a CLP mensual líquido solo si es explícito; si no se menciona, usa null.
- Extrae hasta 12 habilidades técnicas o blandas concretas en "skills".`

export async function generateOfferDraftFromText(sourceText: string): Promise<{
  draft: AiOfferDraft
  usage?: AiUsageMetadata
  scamFlags: ScamFlag[]
}> {
  const { data, usage } = await completeStructuredWithUsage({
    schema: aiDraftSchema,
    schemaHint: SCHEMA_HINT,
    system: SYSTEM_PROMPT,
    userContent: sourceText,
    maxTokens: 1400,
    effort: "low",
  })

  const title = plainText(data.title).slice(0, 180)
  const description = plainText(data.description).slice(0, 5000)
  const skills = [...new Set(data.skills.map((s) => plainText(s).slice(0, 60)).filter(Boolean))].slice(0, 12)
  const location = resolveComunaAndRegion(data.comuna, data.regionSlug)

  let salaryMin = data.salaryMin ?? null
  let salaryMax = data.salaryMax ?? null
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
    const tmp = salaryMin
    salaryMin = salaryMax
    salaryMax = tmp
  }

  const weeklyHours =
    typeof data.weeklyHours === "number" && data.weeklyHours >= 1 && data.weeklyHours <= 60 ? data.weeklyHours : null

  const draft: AiOfferDraft = {
    title,
    description,
    skills,
    modality: data.modality,
    schedule: data.schedule,
    contract: data.contract,
    regionSlug: location.regionSlug,
    comuna: location.comuna,
    salaryMin,
    salaryMax,
    weeklyHours,
  }

  const scamEval = evaluateOfferScamRisk({
    title: draft.title,
    description: draft.description,
    schedule: draft.schedule,
    salary:
      draft.salaryMin || draft.salaryMax
        ? {
            min: draft.salaryMin ?? undefined,
            max: draft.salaryMax ?? undefined,
            currency: "CLP",
            period: "mes",
            basis: "liquido",
          }
        : undefined,
    isDirectPost: true,
  })

  const scamFlags: ScamFlag[] = [...scamEval.flags]
  const privacy = checkDescriptionPrivacyAndSafety(draft.description)
  if (!privacy.ok) {
    scamFlags.push({
      level: "medium",
      code: "privacy_notice",
      message: privacy.reason,
    })
  }

  return { draft, usage, scamFlags }
}
