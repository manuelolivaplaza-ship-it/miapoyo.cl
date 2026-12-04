import { z } from "zod"
import iaConfig from "@/data/config/ia.json"
import type { ChatMessage } from "@/lib/assistant/history"

const GUEST_KEY_STORAGE = "miapoyo:cv:guest-key:v1"
const GUEST_CHATS_STORAGE = "miapoyo:guest-chats:v1"
const GUEST_USAGE_STORAGE = "miapoyo:guest-chat-usage:v1"
const MAX_GUEST_CONVERSATIONS = iaConfig.guest.maxConversations

const encoder = new TextEncoder()
const encode = (bytes: Uint8Array) => {
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  }
  return btoa(chunks.join(""))
}
const decode = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

const guestChatMessageSchema = z.object({
  id: z.string().min(1).max(80),
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(12_000),
  shown: z.string().trim().min(1).max(200).optional(),
})

const guestChatSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(100),
  cargo: z.string().min(1).max(80).nullable(),
  messages: z.array(guestChatMessageSchema).max(iaConfig.guest.chatMaxTurns * 2 + 2),
  updatedAt: z.string(),
  serverToken: z.string().max(300).optional(),
})

const guestVaultPayloadSchema = z.object({
  activeChatId: z.uuid().nullable(),
  chats: z.array(guestChatSchema).max(MAX_GUEST_CONVERSATIONS),
})

export type GuestChat = {
  id: string
  title: string
  cargo: string | null
  messages: ChatMessage[]
  updatedAt: string
  serverToken?: string
}

export interface GuestChatsVault {
  activeChatId: string | null
  chats: GuestChat[]
}

interface EncryptedVaultRecord {
  iv: string
  ciphertext: string
  updatedAt: string
}

async function getOrCreateGuestKey(createIfMissing: boolean): Promise<CryptoKey | null> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null
  try {
    const existing = window.localStorage.getItem(GUEST_KEY_STORAGE)
    if (existing) {
      const raw = decode(existing)
      if (raw.byteLength === 32) {
        return await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"])
      }
    }
    if (!createIfMissing) return null
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"])
    const exported = new Uint8Array(await crypto.subtle.exportKey("raw", key))
    window.localStorage.setItem(GUEST_KEY_STORAGE, encode(exported))
    return key
  } catch {
    return null
  }
}

async function writeVault(vault: GuestChatsVault): Promise<void> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return
  try {
    const key = await getOrCreateGuestKey(true)
    if (!key) return
    const normalized: GuestChatsVault = {
      activeChatId: vault.activeChatId,
      chats: [...vault.chats]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, MAX_GUEST_CONVERSATIONS),
    }
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const bytes = encoder.encode(JSON.stringify(guestVaultPayloadSchema.parse(normalized)))
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes)
    const record: EncryptedVaultRecord = {
      iv: encode(iv),
      ciphertext: encode(new Uint8Array(cipher)),
      updatedAt: new Date().toISOString(),
    }
    window.localStorage.setItem(GUEST_CHATS_STORAGE, JSON.stringify(record))
  } catch {
    // Almacenamiento local no disponible.
  }
}

export async function loadGuestChatsVault(): Promise<GuestChatsVault> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return { activeChatId: null, chats: [] }
  }
  try {
    const raw = window.localStorage.getItem(GUEST_CHATS_STORAGE)
    if (!raw) return { activeChatId: null, chats: [] }
    const record = JSON.parse(raw) as Partial<EncryptedVaultRecord>
    if (!record.iv || !record.ciphertext) return { activeChatId: null, chats: [] }
    const key = await getOrCreateGuestKey(false)
    if (!key) return { activeChatId: null, chats: [] }
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(record.iv) },
      key,
      decode(record.ciphertext),
    )
    const parsed: unknown = JSON.parse(new TextDecoder().decode(plain))
    const validated = guestVaultPayloadSchema.parse(parsed)
    return {
      activeChatId: validated.activeChatId,
      chats: validated.chats.map((c) => ({
        ...c,
        messages: c.messages as ChatMessage[],
      })),
    }
  } catch {
    return { activeChatId: null, chats: [] }
  }
}

export async function saveGuestChat(chat: GuestChat): Promise<GuestChatsVault> {
  const vault = await loadGuestChatsVault()
  const nextChats = [chat, ...vault.chats.filter((item) => item.id !== chat.id)]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_GUEST_CONVERSATIONS)
  const nextVault: GuestChatsVault = {
    activeChatId: chat.id,
    chats: nextChats,
  }
  await writeVault(nextVault)
  return nextVault
}

export async function setActiveGuestChatId(chatId: string | null): Promise<GuestChatsVault> {
  const vault = await loadGuestChatsVault()
  const nextVault: GuestChatsVault = {
    activeChatId: chatId,
    chats: vault.chats,
  }
  await writeVault(nextVault)
  return nextVault
}

export async function deleteGuestChat(chatId: string): Promise<GuestChatsVault> {
  const vault = await loadGuestChatsVault()
  const nextChats = vault.chats.filter((item) => item.id !== chatId)
  const nextActive =
    vault.activeChatId === chatId ? (nextChats[0]?.id ?? null) : vault.activeChatId
  const nextVault: GuestChatsVault = {
    activeChatId: nextActive,
    chats: nextChats,
  }
  await writeVault(nextVault)
  return nextVault
}

export async function exportAllGuestChats(): Promise<GuestChat[]> {
  const vault = await loadGuestChatsVault()
  return vault.chats
}

export function clearGuestChats(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(GUEST_CHATS_STORAGE)
  } catch {
    // Almacenamiento local no disponible.
  }
}

function currentSantiagoDayClient(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Santiago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function readGuestDailyTurnCount(): number {
  if (typeof window === "undefined") return 0
  try {
    const raw = window.localStorage.getItem(GUEST_USAGE_STORAGE)
    if (!raw) return 0
    const parsed = JSON.parse(raw) as { day?: string; count?: number }
    if (parsed.day !== currentSantiagoDayClient()) return 0
    const count = Number(parsed.count ?? 0)
    return Number.isFinite(count) && count > 0 ? Math.min(iaConfig.guest.messagesPerDay, Math.floor(count)) : 0
  } catch {
    return 0
  }
}

export function incrementGuestDailyTurnCount(): number {
  const next = Math.min(iaConfig.guest.messagesPerDay, readGuestDailyTurnCount() + 1)
  if (typeof window === "undefined") return next
  try {
    window.localStorage.setItem(
      GUEST_USAGE_STORAGE,
      JSON.stringify({ day: currentSantiagoDayClient(), count: next }),
    )
  } catch {
    // Almacenamiento local no disponible.
  }
  return next
}

export function deriveGuestChatTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user")
  const source = firstUser?.shown || firstUser?.content || "Conversación"
  const clean = source.replace(/\s+/g, " ").trim()
  return [...clean].slice(0, 90).join("") || "Conversación"
}
