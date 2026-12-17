import policyConfig from "@/data/config/verificacion-empleadores.json"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"

export interface VerificationPolicyResult {
  status: "verified" | "pending_review"
  rule: string
  reasonCode: string
  reasonLabel: string
  rutValid: boolean
  corporateEmail: boolean
  domainMatchesWebsite: boolean
  domain: string | null
  websiteHost: string | null
}

function normalizeHost(raw?: string | null): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`)
    return parsed.hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return null
  }
}

export function isDomainMatchingWebsite(emailDomain: string | null, websiteHost: string | null): boolean {
  if (!emailDomain || !websiteHost) return false
  return (
    emailDomain === websiteHost ||
    emailDomain.endsWith(`.${websiteHost}`) ||
    websiteHost.endsWith(`.${emailDomain}`)
  )
}

export function evaluateEmployerAutoVerification(input: {
  rut: string
  email: string
  website?: string | null
  domainAlreadyUsed: boolean
  configOverride?: { autoVerify?: boolean }
}): VerificationPolicyResult {
  const autoVerify = input.configOverride?.autoVerify ?? Boolean(policyConfig.autoVerify)
  const rutValid = validateChileanRut(input.rut).valid
  const domain = extractEmailDomain(input.email)
  const corporateEmail = Boolean(domain && isCorporateEmailDomain(domain))
  const websiteHost = normalizeHost(input.website)
  const domainMatchesWebsite = isDomainMatchingWebsite(domain, websiteHost)

  if (!autoVerify) {
    return {
      status: "pending_review",
      rule: "manual_toggle",
      reasonCode: "verificacion_manual_activada",
      reasonLabel: "La verificación automática está desactivada temporalmente; revisaremos tu solicitud manualmente.",
      rutValid,
      corporateEmail,
      domainMatchesWebsite,
      domain,
      websiteHost,
    }
  }

  if (policyConfig.rules.requireValidRutMod11 && !rutValid) {
    return {
      status: "pending_review",
      rule: "rut_mod11",
      reasonCode: "rut_invalido",
      reasonLabel: "El RUT ingresado no pasa la validación de dígito verificador (módulo 11).",
      rutValid,
      corporateEmail,
      domainMatchesWebsite,
      domain,
      websiteHost,
    }
  }

  if (policyConfig.rules.requireCorporateEmail && !corporateEmail) {
    return {
      status: "pending_review",
      rule: "corporate_email",
      reasonCode: "correo_gratuito",
      reasonLabel: "El correo no corresponde a un dominio corporativo propio.",
      rutValid,
      corporateEmail,
      domainMatchesWebsite,
      domain,
      websiteHost,
    }
  }

  if (policyConfig.rules.requireDomainMatchWebsite && !domainMatchesWebsite) {
    return {
      status: "pending_review",
      rule: "domain_website_match",
      reasonCode: "dominio_distinto_sitio",
      reasonLabel: "El dominio del correo no coincide con el sitio web declarado de la empresa.",
      rutValid,
      corporateEmail,
      domainMatchesWebsite,
      domain,
      websiteHost,
    }
  }

  if (policyConfig.rules.requireUniqueDomain && input.domainAlreadyUsed) {
    return {
      status: "pending_review",
      rule: "unique_domain",
      reasonCode: "dominio_ya_registrado",
      reasonLabel: "Ese dominio corporativo ya está asociado a otra empresa registrada.",
      rutValid,
      corporateEmail,
      domainMatchesWebsite,
      domain,
      websiteHost,
    }
  }

  return {
    status: "verified",
    rule: "auto_v1",
    reasonCode: "verificada_automaticamente",
    reasonLabel: "Verificada automáticamente (RUT válido, correo corporativo y dominio coincidente).",
    rutValid,
    corporateEmail,
    domainMatchesWebsite,
    domain,
    websiteHost,
  }
}
