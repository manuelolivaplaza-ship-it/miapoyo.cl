import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { ia } from "@/lib/ai/config"
import { assistantMessageSchema } from "@/lib/assistant/history"
import { getCargo } from "@/lib/data/official"

const importChatSchema = z.object({
  id: z.uuid(),
  cargo: z.string().min(1).max(80).nullable(),
  messages: z.array(assistantMessageSchema).min(2).max(200),
})

const payloadSchema = z.object({
  consent: z.literal(true),
  chats: z.array(importChatSchema).min(1).max(ia.guest.maxConversations),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  const body = await request.json().catch(() => null)
  const parsed = payloadSchema.safeParse(body)
  if (!parsed.success) {
    return privateJson({ message: "No pudimos validar las conversaciones para importar." }, 400)
  }

  let importedCount = 0
  for (const chat of parsed.data.chats) {
    if (chat.cargo && !getCargo(chat.cargo)) continue
    const firstMessage = chat.messages[0].shown || chat.messages[0].content
    const title = [...firstMessage.replace(/\s+/g, " ").trim()].slice(0, 90).join("") || "Conversación"
    const { error } = await auth.supabase.from("miapoyo_chats").insert({
      id: chat.id,
      user_id: auth.user.id,
      title,
      cargo: chat.cargo,
      mode: chat.cargo ? "interview" : "chat",
      messages: chat.messages,
    })
    if (!error) importedCount += 1
  }

  return privateJson({ importedCount })
}
