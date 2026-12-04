import "server-only"
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { isProductionRuntime } from "./config"

export const GUEST_COOKIE_NAME = "miapoyo_guest"
const COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

function stripPortAndBrackets(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.startsWith("[")) {
    const closing = trimmed.indexOf("]")
    if (closing > 1) return trimmed.slice(1, closing)
  }
  const parts = trimmed.split(":")
  if (parts.length === 2 && /^\d+\.\d+\.\d+\.\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    return parts[0]
  }
  return trimmed
}

function isValidIpv4(ip: string): boolean {
  const octets = ip.split(".")
  if (octets.length !== 4) return false
  return octets.every((octet) => {
    if (!/^\d{1,3}$/.test(octet)) return false
    const n = Number(octet)
    return n >= 0 && n <= 255
  })
}

function expandIpv6(ip: string): string[] | null {
  const zoneIdx = ip.indexOf("%")
  const clean = zoneIdx >= 0 ? ip.slice(0, zoneIdx) : ip
  const halves = clean.split("::")
  if (halves.length > 2) return null

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : []
  let right = halves[1] ? halves[1].split(":").filter(Boolean) : []

  // Soporta IPv4 embebido al final de IPv6 (ej. ::ffff:192.0.2.1)
  const lastRight = right[right.length - 1]
  const lastLeft = halves.length === 1 ? left[left.length - 1] : undefined
  if (lastRight && isValidIpv4(lastRight)) {
    const octets = lastRight.split(".").map((o) => Number(o))
    right = [
      ...right.slice(0, -1),
      ((octets[0] << 8) | octets[1]).toString(16),
      ((octets[2] << 8) | octets[3]).toString(16),
    ]
  } else if (lastLeft && isValidIpv4(lastLeft)) {
    const octets = lastLeft.split(".").map((o) => Number(o))
    left.splice(
      -1,
      1,
      ((octets[0] << 8) | octets[1]).toString(16),
      ((octets[2] << 8) | octets[3]).toString(16),
    )
  }

  const missing = 8 - (left.length + right.length)
  if (halves.length === 1 && missing !== 0) return null
  if (halves.length === 2 && missing < 0) return null

  const full = [...left, ...Array<string>(Math.max(0, missing)).fill("0"), ...right]
  if (full.length !== 8) return null
  if (!full.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g))) return null
  return full.map((g) => g.toLowerCase().padStart(4, "0"))
}

export function normalizeIpPrefix(rawIp: string | null | undefined): string {
  if (!rawIp) return "unknown"
  const candidate = stripPortAndBrackets(rawIp)
  if (!candidate) return "unknown"

  if (isValidIpv4(candidate)) {
    return candidate
  }

  const expanded = expandIpv6(candidate)
  if (!expanded) return "unknown"

  // IPv4-mapped IPv6 (::ffff:a.b.c.d)
  if (
    expanded[0] === "0000" &&
    expanded[1] === "0000" &&
    expanded[2] === "0000" &&
    expanded[3] === "0000" &&
    expanded[4] === "0000" &&
    expanded[5] === "ffff"
  ) {
    const hi = parseInt(expanded[6], 16)
    const lo = parseInt(expanded[7], 16)
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
  }

  return `${expanded.slice(0, 4).join(":")}::/64`
}

export function extractIpPrefix(request: Request): string {
  const xff = request.headers.get("x-forwarded-for")
  const firstForwarded = xff?.split(",")[0]?.trim()
  const raw = firstForwarded || request.headers.get("x-real-ip")?.trim() || ""
  return normalizeIpPrefix(raw)
}

export function hasGuestSigningSecret(): boolean {
  return Boolean(process.env.GUEST_IDENTITY_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
}

export function getGuestSigningSecret(): string {
  const explicit = process.env.GUEST_IDENTITY_SECRET?.trim()
  if (explicit) return explicit
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (serviceRole) {
    return createHash("sha256").update(`miapoyo-guest:${serviceRole}`).digest("hex")
  }
  if (isProductionRuntime()) {
    throw new Error("Missing guest signing secret in production runtime.")
  }
  return "miapoyo-dev-guest-secret"
}

function signGuestId(guestId: string): string {
  const sig = createHmac("sha256", getGuestSigningSecret()).update(guestId).digest("base64url")
  return `${guestId}.${sig}`
}

function verifySignedCookie(value: string): string | null {
  const dot = value.indexOf(".")
  if (dot <= 0) return null
  const guestId = value.slice(0, dot)
  const providedSig = value.slice(dot + 1)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(guestId)) {
    return null
  }
  const expectedSig = createHmac("sha256", getGuestSigningSecret()).update(guestId).digest("base64url")
  const a = Buffer.from(providedSig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return guestId
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=")
    if (eq <= 0) continue
    const key = part.slice(0, eq).trim()
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim())
    }
  }
  return null
}

function serializeGuestCookie(signedValue: string): string {
  const parts = [
    `${GUEST_COOKIE_NAME}=${encodeURIComponent(signedValue)}`,
    "Path=/",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ]
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure")
  }
  return parts.join("; ")
}

export interface GuestIdentity {
  guestId: string
  ipPrefix: string
  cookieToSet?: string
}

export function resolveGuestIdentity(request: Request): GuestIdentity {
  const ipPrefix = extractIpPrefix(request)
  const rawCookie = readCookieFromHeader(request.headers.get("cookie"), GUEST_COOKIE_NAME)
  const existingId = rawCookie ? verifySignedCookie(rawCookie) : null

  if (existingId) {
    return { guestId: existingId, ipPrefix }
  }

  const guestId = randomUUID()
  const cookieToSet = serializeGuestCookie(signGuestId(guestId))
  return { guestId, ipPrefix, cookieToSet }
}

export function applyGuestCookie(response: Response, cookieToSet?: string): Response {
  if (cookieToSet) {
    response.headers.append("Set-Cookie", cookieToSet)
  }
  return response
}
