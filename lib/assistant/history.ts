import { z } from "zod"
import iaConfig from "@/data/config/ia.json"
import { chatCardSchema } from "./cards"

export const CHAT_HISTORY_PAGE_SIZE = 24
export const SAVED_MESSAGE_LIMIT = 200
export const assistantMessageSchema = z.object({
  id: z.string().min(1).max(80),
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(12_000),
  shown: z.string().trim().min(1).max(200).optional(),
  card: chatCardSchema.optional(),
}).refine((message) => message.role !== "user" || message.content.length <= iaConfig.limits.chatMessageMaxChars)

export const saveChatSchema = z.object({
  id: z.uuid(),
  revision: z.number().int().min(1).max(2_147_483_647).nullable(),
  cargo: z.string().min(1).max(80).nullable(),
  messages: z.array(assistantMessageSchema).min(2).max(SAVED_MESSAGE_LIMIT).refine((messages) =>
    messages.length % 2 === 0 && messages.every((message, index) => message.role === (index % 2 === 0 ? "user" : "assistant")) &&
    new Set(messages.map(({ id }) => id)).size === messages.length,
  ),
})

export type ChatMessage = z.infer<typeof assistantMessageSchema>
export type SavedChat = z.infer<typeof saveChatSchema> & { title: string; updatedAt: string }
export type ChatSummary = Pick<SavedChat, "id" | "title" | "updatedAt">
export type ChatHistoryPage = { chats: ChatSummary[]; nextOffset: number | null }
