import "server-only"

import dns from "node:dns/promises"
import net from "node:net"

const MAX_REDIRECTS = 3
const MAX_FEED_BYTES = 5 * 1024 * 1024

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".")
  if (parts.length !== 4) return null
  let out = 0
  for (const part of parts) {
    const num = Number(part)
    if (!Number.isInteger(num) || num < 0 || num > 255) return null
    out = (out << 8) | num
  }
  return out >>> 0
}

function inIpv4Cidr(ipInt: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base)
  if (baseInt === null) return false
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0
  return (ipInt & mask) === (baseInt & mask)
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase()
  if (!ip) return true

  // IPv4-mapped IPv6 (e.g., ::ffff:127.0.0.1)
  if (ip.startsWith("::ffff:")) {
    const v4 = ip.slice(7)
    if (net.isIPv4(v4)) return isBlockedIp(v4)
  }

  if (net.isIPv4(ip)) {
    const ipInt = ipv4ToInt(ip)
    if (ipInt === null) return true
    return (
      inIpv4Cidr(ipInt, "0.0.0.0", 8) ||
      inIpv4Cidr(ipInt, "10.0.0.0", 8) ||
      inIpv4Cidr(ipInt, "100.64.0.0", 10) || // CGNAT
      inIpv4Cidr(ipInt, "127.0.0.0", 8) || // loopback
      inIpv4Cidr(ipInt, "169.254.0.0", 16) || // link-local / cloud metadata
      inIpv4Cidr(ipInt, "172.16.0.0", 12) ||
      inIpv4Cidr(ipInt, "192.0.0.0", 24) ||
      inIpv4Cidr(ipInt, "192.0.2.0", 24) ||
      inIpv4Cidr(ipInt, "192.168.0.0", 16) ||
      inIpv4Cidr(ipInt, "198.18.0.0", 15) ||
      inIpv4Cidr(ipInt, "198.51.100.0", 24) ||
      inIpv4Cidr(ipInt, "203.0.113.0", 24) ||
      inIpv4Cidr(ipInt, "224.0.0.0", 4) || // multicast
      inIpv4Cidr(ipInt, "240.0.0.0", 4) // reserved
    )
  }

  if (net.isIPv6(ip)) {
    if (ip === "::" || ip === "::1") return true
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true // ULA fc00::/7
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true // link-local fe80::/10
    if (ip.startsWith("ff")) return true // multicast
    return false
  }

  return true
}

export async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(rawUrl.trim())
  } catch {
    throw new Error("URL de feed inválida.")
  }

  if (url.protocol !== "https:") {
    throw new Error("El feed debe usar protocolo HTTPS.")
  }

  if (url.username || url.password) {
    throw new Error("No se permiten credenciales embebidas en la URL del feed.")
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "")
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("El host del feed no es público.")
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error("La dirección IP del feed pertenece a un rango privado o bloqueado.")
    }
    return url
  }

  const resolved = await dns.lookup(host, { all: true }).catch(() => [])
  if (!resolved || resolved.length === 0) {
    throw new Error("No pudimos resolver el dominio del feed.")
  }

  for (const record of resolved) {
    if (isBlockedIp(record.address)) {
      throw new Error("El dominio del feed resuelve a una IP privada o reservada.")
    }
  }

  return url
}

export async function safeFetchPublicHttps(
  rawUrl: string,
  options?: { timeoutMs?: number; maxBytes?: number },
): Promise<{ text: string; finalUrl: string; contentType: string }> {
  const timeoutMs = options?.timeoutMs ?? 8000
  const maxBytes = options?.maxBytes ?? MAX_FEED_BYTES

  let currentUrl = await assertSafePublicHttpsUrl(rawUrl)

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      headers: {
        Accept: "application/json, application/xml, text/xml;q=0.9, */*;q=0.1",
        "User-Agent": "MiApoyoFeedBot/1.0 (+https://miapoyo.cl/empresas/publicar)",
      },
      signal: AbortSignal.timeout(timeoutMs),
    })

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location")
      if (!loc) throw new Error("Redirección sin destino en el feed.")
      if (hop === MAX_REDIRECTS) throw new Error("Demasiadas redirecciones al consultar el feed.")
      const next = new URL(loc, currentUrl)
      currentUrl = await assertSafePublicHttpsUrl(next.toString())
      continue
    }

    if (!res.ok) {
      throw new Error(`El feed respondió HTTP ${res.status}.`)
    }

    const lenHeader = Number(res.headers.get("content-length") ?? 0)
    if (Number.isFinite(lenHeader) && lenHeader > maxBytes) {
      throw new Error("El feed supera el límite de 5 MB.")
    }

    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.byteLength > maxBytes) {
      throw new Error("El feed supera el límite de 5 MB.")
    }

    return {
      text: buf.toString("utf8"),
      finalUrl: currentUrl.toString(),
      contentType: res.headers.get("content-type") ?? "",
    }
  }

  throw new Error("No se pudo obtener el feed de forma segura.")
}
