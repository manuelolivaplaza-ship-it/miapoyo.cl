// Eventos de GA4. gtag solo se carga en producción (ver components/site/analytics.tsx).
// En desarrollo los eventos se imprimen en la consola para poder probarlos.

// Lista completa de eventos (P1, P5, P6, P7). Nunca se envían datos personales,
// texto del CV ni del chat: solo categorías, slugs y contadores.
export type AnalyticsEvent =
  // Navegación y datos
  | "search_submit"
  | "search_suggestion_select"
  | "salary_view"
  | "skills_view"
  | "guide_view"
  | "download_csv"
  | "embed_copy"
  // Herramientas de IA (P5)
  | "cv_upload"
  | "cv_analysis_complete"
  | "cv_save"
  | "cv_start"
  | "cv_ai_edit"
  | "cv_score_view"
  | "cv_download"
  | "cv_course_click"
  | "chat_start"
  | "chat_message"
  | "interview_sim_start"
  | "interview_sim_finish"
  | "chat_tool_use"
  | "rate_limit_hit"
  // Alertas v1 (P6)
  | "alert_create"
  | "alert_update"
  | "alert_delete"
  | "alert_match_view"
  | "job_view"
  | "job_profile_complete"
  | "portal_outbound_click"
  | "job_match_view"
  | "job_save"
  | "job_apply_click"
  | "job_cv_adapt"
  | "job_course_click"
  | "job_click_source"
  | "push_optin_coming_soon_click"
  // Cuenta
  | "sign_up"
  // Empresas
  | "employer_publish_view"
  | "employer_signup_step"
  | "employer_signup_click"
  | "employer_signup_submit"
  | "employer_email_confirmed"
  | "employer_verified"
  | "employer_offer_created"
  | "employer_offer_published"
  | "employer_publish_click"
  | "employer_publish_submit"
  | "employer_claim_click"
  | "employer_claim_submit"
  | "employer_ats_connect_click"
  | "employer_ats_connect_done"
  | "employer_bulk_upload"
  | "competitor_source_click"
  | "login"
  | "profile_level"
  // Embudo ProgramBI
  | "click_programbi"
  // Calculadoras
  | "calc_use"
  // Core Web Vitals de campo (P7)
  | "web_vitals"

/** Parámetros de evento. Nunca datos personales. */
export type AnalyticsParams = Record<string, string | number | boolean | undefined>

/** Tipos de página que se envían como `page_type` en todos los eventos. */
export type PageType =
  | "home"
  | "sueldos_hub"
  | "sueldos_ficha"
  | "sueldos_region"
  | "carreras"
  | "desempleo"
  | "guia"
  | "herramienta"
  | "alertas"
  | "empleos"
  | "empresas"
  | "indice"
  | "institucional"

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    dataLayer?: unknown[]
  }
}

/** Deriva el tipo de página desde la ruta. */
export function pageTypeFor(pathname: string): PageType {
  const [, first, second] = pathname.split("/")
  switch (first) {
    case "":
      return "home"
    case "sueldos":
      if (!second) return "sueldos_hub"
      return second === "region" ? "sueldos_region" : "sueldos_ficha"
    case "carreras":
      return "carreras"
    case "datos":
      return second === "desempleo" ? "desempleo" : "institucional"
    case "guias":
      return "guia"
    case "herramientas":
    case "app":
    case "panel":
    case "curriculum":
    case "cv":
    case "crear-curriculum":
    case "asistente":
      return "herramienta"
    case "alertas":
      return "alertas"
    case "empleos":
      return "empleos"
    case "empresas":
      return "empresas"
    case "indice":
      return "indice"
    default:
      return "institucional"
  }
}

// ---------- Consentimiento ----------

export const CONSENT_KEY = "miapoyo-consent"
const CONSENT_EVENT = "miapoyo:consent"

export type ConsentChoice = "granted" | "denied" | null

export function readConsent(): ConsentChoice {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY)
    return v === "granted" || v === "denied" ? v : null
  } catch {
    return null
  }
}

/** Guarda la elección (si el navegador lo permite) y actualiza el modo de consentimiento de Google. */
export function writeConsent(choice: "granted" | "denied") {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice)
  } catch {
    // Sin almacenamiento: la elección vale solo para esta visita.
  }
  window.gtag?.("consent", "update", { analytics_storage: choice })
  window.dispatchEvent(new Event(CONSENT_EVENT))
}

export function subscribeConsent(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/**
 * GA4 carga solo si: producción + NEXT_PUBLIC_GA_ID + el sitio se abre en el dominio final.
 * Nunca en localhost, vistas previas ni staging.
 */
export function analyticsAvailable(hostname: string): boolean {
  if (process.env.NODE_ENV !== "production" || !process.env.NEXT_PUBLIC_GA_ID) return false
  try {
    const finalHost = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://miapoyo.cl").host
    return hostname === finalHost
  } catch {
    return false
  }
}

export function track(event: AnalyticsEvent, params: AnalyticsParams = {}) {
  if (typeof window === "undefined") return
  const withPage = { page_type: pageTypeFor(window.location.pathname), ...params }
  if (window.gtag) {
    window.gtag("event", event, withPage)
  } else if (process.env.NODE_ENV === "development") {
    console.info("[analytics]", event, withPage)
  }
}

/** Dispara el evento una sola vez por sesión de navegador para evitar duplicados al recargar. */
export function trackOncePerSession(dedupKey: string, event: AnalyticsEvent, params: AnalyticsParams = {}) {
  if (typeof window === "undefined") return
  const storageKey = `miapoyo:ev:${dedupKey}`
  try {
    if (window.sessionStorage.getItem(storageKey) === "1") return
    window.sessionStorage.setItem(storageKey, "1")
  } catch {
    // sessionStorage deshabilitado: continúa con el envío normal
  }
  track(event, params)
}
