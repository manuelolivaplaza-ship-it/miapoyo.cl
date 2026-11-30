// Tipos de la respuesta de /api/cv/analyze. Sin dependencias de servidor: los usa el cliente.

export type CheckStatus = "ok" | "revisar" | "info"

export interface AtsCheck {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

export interface SourceLine {
  sourceName: string
  sourceUrl: string
  series: string
  period: string
  downloadedAtLabel: string
  method: string
  n?: number
  methodAnchor: string
}

export interface SalaryBlock {
  /** «Chile» o el nombre de la región. */
  scopeLabel: string
  /** null = sin dato suficiente según el estándar del INE. */
  p25: number | null
  p50: number | null
  p75: number | null
  hasRange: boolean
  source: SourceLine
}

export interface CvAnalysisResult {
  cargo: { slug: string; name: string; sueldoHref: string }
  regionName: string | null
  ats: {
    checks: AtsCheck[]
    keywords: { present: string[]; absent: string[]; method: string }
    words: number
    pages: number | null
  }
  achievements: { original: string; rewritten: string; missing: string }[]
  improvements: { area: string; suggestion: string }[]
  flags: {
    hiddenInstructions: boolean
    redacted: { rut: number; email: number; phone: number }
  }
  salary: {
    groupName: string
    national: SalaryBlock | null
    region: SalaryBlock | null
  }
  skills: { status: "no-determinable"; message: string; href: string }
  learn: {
    label: string
    courses: { id: string; title: string; skill: string; useCase: string; href: string }[]
  }
  links: { guideHref: string; guideLabel: string; sueldoHref: string }
}

export interface ApiError {
  error: string
  message: string
  retryAfterSeconds?: number
}
