import { siteConfig } from "./site"

/**
 * Enlace a ProgramBI con UTM.
 * utm_campaign = sección de MiApoyo desde donde se hace clic.
 * utm_content = curso, cuando el enlace apunta a uno.
 */
export function programbiUrl(section: string, path = "/", course?: string) {
  const url = new URL(path, siteConfig.programbi.url)
  url.searchParams.set("utm_source", "miapoyo")
  url.searchParams.set("utm_medium", "referral")
  url.searchParams.set("utm_campaign", section)
  if (course) url.searchParams.set("utm_content", course)
  return url.toString()
}
