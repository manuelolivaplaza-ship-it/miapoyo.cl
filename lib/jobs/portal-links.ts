import portalesConfig from "@/data/config/portales-enlace.json"

export interface PortalOutboundLink {
  id: string
  nombre: string
  url: string
}

export interface PortalLinksContext {
  cargo?: string
  cargoSlug?: string
  ciudad?: string
  regionSlug?: string
  isPublicSector?: boolean
}

export function slugifyPortalTerm(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
}

function isDisallowedPortalUrl(url: string): boolean {
  const lower = url.toLowerCase()
  return lower.includes("linkedin.") || lower.includes("trabajando.c")
}

export function buildPortalOutboundLinks(ctx: PortalLinksContext): PortalOutboundLink[] {
  if (!portalesConfig.enabled) return []

  const cargoClean = (ctx.cargo ?? "").trim()
  const ciudadClean = (ctx.ciudad ?? "").trim() || "Chile"
  const cargoSlug = ctx.cargoSlug ? slugifyPortalTerm(ctx.cargoSlug) : slugifyPortalTerm(cargoClean)
  const regionMap = portalesConfig.regionSlugMap as Record<string, string>
  const regionSlug = ctx.regionSlug ? (regionMap[ctx.regionSlug] ?? "") : ""
  const isPublicCargo =
    Boolean(ctx.isPublicSector) ||
    Boolean(ctx.cargoSlug && portalesConfig.publicSectorCargos.includes(ctx.cargoSlug))

  const queryCombined = [cargoClean, ciudadClean === "Chile" ? "" : ciudadClean].filter(Boolean).join(" ")

  const links: PortalOutboundLink[] = []
  let indeedCount = 0

  for (const portal of portalesConfig.portales) {
    if (!portal.enabled) continue
    if (portal.onlyPublicSectorOrPublicExpired && !isPublicCargo) continue
    if (portal.id === "indeed" && indeedCount >= (portal.maxPerPage ?? 1)) continue

    let url = ""
    if (portal.genericUrl) {
      url = portal.genericUrl
    } else if (portal.id === "computrabajo") {
      if (cargoSlug && regionSlug && portal.patternWithRegion) {
        url = portal.patternWithRegion
          .replace("{cargo-slug}", cargoSlug)
          .replace("{region-slug}", regionSlug)
      } else if (cargoSlug && portal.patternNoRegion) {
        url = portal.patternNoRegion.replace("{cargo-slug}", cargoSlug)
      } else {
        url = portal.fallbackUrl ?? ""
      }
    } else if (portal.id === "laborum") {
      url = cargoSlug && portal.pattern ? portal.pattern.replace("{cargo-slug}", cargoSlug) : (portal.fallbackUrl ?? "")
    } else if (portal.id === "chiletrabajos") {
      url =
        queryCombined && portal.pattern
          ? portal.pattern.replace("{query-encoded}", encodeURIComponent(queryCombined))
          : (portal.fallbackUrl ?? "")
    } else if (portal.id === "indeed") {
      url = portal.pattern
        ? portal.pattern
            .replace("{cargo-encoded}", encodeURIComponent(cargoClean || "empleo"))
            .replace("{ciudad-encoded}", encodeURIComponent(ciudadClean))
        : (portal.fallbackUrl ?? "")
      indeedCount++
    }

    if (!url || isDisallowedPortalUrl(url)) continue
    links.push({
      id: portal.id,
      nombre: portal.nombre,
      url,
    })
  }

  return links
}
