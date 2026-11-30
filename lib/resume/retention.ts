export const CV_STORAGE_KEY = "miapoyo:cv:cifrado:v1"

export interface VaultRecord {
  owner: string
  salt: string
  iv: string
  ciphertext: string
  expiresAt: number
}

export function expiryAfterActivity(now = new Date()) {
  const expires = new Date(now)
  const day = expires.getUTCDate()
  expires.setUTCDate(1)
  expires.setUTCFullYear(expires.getUTCFullYear() + 1)
  const lastDay = new Date(Date.UTC(expires.getUTCFullYear(), expires.getUTCMonth() + 1, 0)).getUTCDate()
  expires.setUTCDate(Math.min(day, lastDay))
  return expires.getTime()
}

function isRecord(value: unknown): value is VaultRecord {
  if (!value || typeof value !== "object") return false
  const record = value as Record<string, unknown>
  return [record.owner, record.salt, record.iv, record.ciphertext].every((item) => typeof item === "string") &&
    typeof record.expiresAt === "number" && Number.isFinite(record.expiresAt)
}

export function readCvRecords() {
  try {
    const raw = window.localStorage.getItem(CV_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    const active = Array.isArray(parsed) ? parsed.filter((record) => isRecord(record) && record.expiresAt > Date.now()) : []
    if (!Array.isArray(parsed) || active.length !== parsed.length) writeCvRecords(active)
    return active
  } catch {
    return []
  }
}

export function writeCvRecords(records: VaultRecord[]) {
  if (records.length) window.localStorage.setItem(CV_STORAGE_KEY, JSON.stringify(records))
  else window.localStorage.removeItem(CV_STORAGE_KEY)
}
