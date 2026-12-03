import { z } from "zod"
import { resumeDataSchema } from "@reactive-resume/schema/resume/data"
import { resumeSchema, type Resume } from "./model"
import { fromReactiveResume } from "./rr-bridge"
import { expiryAfterActivity, readCvRecords, writeCvRecords, type VaultRecord } from "./retention"

const encoder = new TextEncoder()
const encode = (bytes: Uint8Array) => {
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 8192) chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  return btoa(chunks.join(""))
}
const decode = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
// La copia guarda el CV del editor (Reactive Resume) o, en copias antiguas, el CV simple de MiApoyo.
const storedSchema = z.union([
  z.object({ format: z.literal("reactive-resume"), name: z.string().max(64).optional(), data: resumeDataSchema }),
  resumeSchema,
])
export type StoredCv = z.infer<typeof storedSchema>

const ownerKey = async (email: string) => encode(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(email.trim().toLowerCase()))))
const withLock = async <T,>(task: () => T | Promise<T>) =>
  navigator.locks ? navigator.locks.request("miapoyo-cv-vault", task) : task()

async function secret(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"])
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 }, material,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  )
}

async function decrypt(record: VaultRecord, password: string) {
  const key = await secret(password, decode(record.salt))
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(record.iv), additionalData: encoder.encode(record.owner) }, key, decode(record.ciphertext),
  )
  const result: unknown = JSON.parse(new TextDecoder().decode(plain))
  return storedSchema.parse(result)
}

export async function hasSavedCv(email: string) {
  const owner = await ownerKey(email)
  return readCvRecords().some((record) => record.owner === owner)
}

export async function loadSavedCv(email: string, password: string) {
  const owner = await ownerKey(email)
  return withLock(async () => {
    const records = readCvRecords()
    const selected = records.find((record) => record.owner === owner)
    if (!selected) return null
    const resume = await decrypt(selected, password)
    writeCvRecords(records.map((record) => record.owner === owner ? { ...record, expiresAt: expiryAfterActivity() } : record))
    return resume
  })
}

export async function saveCv(email: string, password: string, resume: StoredCv) {
  const owner = await ownerKey(email)
  return withLock(async () => {
    const records = readCvRecords()
    const existing = records.find((record) => record.owner === owner)
    if (existing) await decrypt(existing, password)
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const key = await secret(password, salt)
    const bytes = encoder.encode(JSON.stringify(storedSchema.parse(resume)))
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(owner) }, key, bytes)
    writeCvRecords([...records.filter((record) => record.owner !== owner), {
      owner, salt: encode(salt), iv: encode(iv), ciphertext: encode(new Uint8Array(cipher)), expiresAt: expiryAfterActivity(),
    }])
  })
}

export async function deleteSavedCv(email: string, password: string) {
  const owner = await ownerKey(email)
  return withLock(async () => {
    const records = readCvRecords()
    const selected = records.find((record) => record.owner === owner)
    if (!selected) return
    await decrypt(selected, password)
    writeCvRecords(records.filter((record) => record.owner !== owner))
  })
}

export async function exportEncryptedCv(email: string) {
  const owner = await ownerKey(email)
  return readCvRecords().find((record) => record.owner === owner) ?? null
}

export async function removeAccountCv(email: string) {
  const owner = await ownerKey(email)
  return withLock(() => writeCvRecords(readCvRecords().filter((record) => record.owner !== owner)))
}

/** CV simple de MiApoyo a partir de una copia guardada (para Empleos y el calce con ofertas). */
export function storedToResume(cv: StoredCv): Resume {
  return "format" in cv ? fromReactiveResume(cv.data).resume : cv
}
