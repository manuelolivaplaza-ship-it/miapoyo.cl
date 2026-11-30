import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { CHAT_HISTORY_PAGE_SIZE, saveChatSchema, type SavedChat } from "@/lib/assistant/history"
import { getCargo } from "@/lib/data/official"

const fields = "id, title, revision, updated_at"
const failure = () => privateJson({ message: "No pudimos acceder a tus conversaciones. Intenta de nuevo." }, 503)
const missing = () => privateJson({ message: "Esta conversación ya no está disponible." }, 404)
const changed = () => privateJson({ message: "La conversación cambió en otra pestaña o ya no existe. Abre el historial o guarda una copia." }, 409)

export async function GET(request: Request) {
  await connection()
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  const params = new URL(request.url).searchParams
  const id = params.get("id")
  const query = auth.supabase.from("miapoyo_chats")
  if (id) {
    if (!z.uuid().safeParse(id).success) return missing()
    const { data, error } = await query.select(`${fields}, messages, cargo`).eq("user_id", auth.user.id).eq("id", id).maybeSingle()
    if (error) return failure()
    if (!data) return missing()
    const parsed = saveChatSchema.safeParse(data)
    if (!parsed.success) return failure()
    const chat: SavedChat = { ...parsed.data, title: data.title, updatedAt: data.updated_at }
    return privateJson(chat)
  }
  const offset = Number(params.get("offset") ?? 0)
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) return privateJson({ message: "Página inválida." }, 400)
  const { data, error } = await query.select(fields).eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false }).order("id", { ascending: false })
    .range(offset, offset + CHAT_HISTORY_PAGE_SIZE)
  if (error || !data) return failure()
  return privateJson({
    chats: data.slice(0, CHAT_HISTORY_PAGE_SIZE).map((chat) => ({ id: chat.id, title: chat.title, updatedAt: chat.updated_at })),
    nextOffset: data.length > CHAT_HISTORY_PAGE_SIZE ? offset + CHAT_HISTORY_PAGE_SIZE : null,
  })
}

export async function PUT(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  const body = await request.text()
  if (Buffer.byteLength(body) > 1_200_000) return privateJson({ message: "La conversación es demasiado larga para guardarla." }, 413)
  let payload: unknown
  try { payload = JSON.parse(body) } catch { return privateJson({ message: "No pudimos leer la conversación." }, 400) }
  const parsed = saveChatSchema.safeParse(payload)
  if (!parsed.success || (parsed.data.cargo && !getCargo(parsed.data.cargo))) {
    return privateJson({ message: "Revisa el contenido de la conversación." }, 400)
  }
  const { id, messages, revision, cargo } = parsed.data
  const content = { messages, cargo, mode: cargo ? "interview" : "chat" }
  const query = auth.supabase.from("miapoyo_chats")
  const firstMessage = messages[0].shown || messages[0].content
  const title = [...firstMessage.replace(/\s+/g, " ").trim()].slice(0, 90).join("")
  const { data, error } = revision === null
    ? await query.insert({ ...content, id, user_id: auth.user.id, title }).select(fields).single()
    : await query.update(content).eq("user_id", auth.user.id).eq("id", id).eq("revision", revision).select(fields).maybeSingle()
  if (error?.code === "23505" || (!data && !error)) {
    const current = await auth.supabase.from("miapoyo_chats").select("id, revision, messages, cargo")
      .eq("user_id", auth.user.id).eq("id", id).maybeSingle()
    const stored = saveChatSchema.safeParse(current.data)
    if (stored.success && stored.data.cargo === cargo && JSON.stringify(stored.data.messages) === JSON.stringify(messages)) {
      return privateJson({ id, revision: stored.data.revision })
    }
    return changed()
  }
  if (error || !data) return failure()
  return privateJson({ id: data.id, revision: data.revision })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  const id = new URL(request.url).searchParams.get("id")
  if (!z.uuid().safeParse(id).success) return missing()
  const { error } = await auth.supabase.from("miapoyo_chats").delete().eq("user_id", auth.user.id).eq("id", id)
  return error ? failure() : privateJson({ deleted: true })
}
