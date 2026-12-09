import "server-only"

import crypto from "node:crypto"

function resolveEncryptionKey(): Buffer {
  const raw =
    process.env.MIAPOYO_ENCRYPTION_KEY?.trim() ||
    process.env.GUEST_IDENTITY_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Falta clave de cifrado (MIAPOYO_ENCRYPTION_KEY o GUEST_IDENTITY_SECRET) en producción.")
    }
    return crypto.createHash("sha256").update("miapoyo-dev-encryption-key").digest()
  }

  return crypto.createHash("sha256").update(raw, "utf8").digest()
}

export function encryptSecret(plaintext: string): string {
  const key = resolveEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(":")
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Formato de secreto cifrado inválido.")
  }
  const key = resolveEncryptionKey()
  const iv = Buffer.from(parts[1], "base64url")
  const tag = Buffer.from(parts[2], "base64url")
  const payload = Buffer.from(parts[3], "base64url")
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(payload), decipher.final()]).toString("utf8")
}
