import "server-only"
import type { z } from "zod"
import { aiApiKey, aiBaseUrl, aiModel, type ReasoningEffort } from "./config"

export class OpenCodeApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly requestId?: string | null,
  ) {
    super(message)
    this.name = "OpenCodeApiError"
  }
}

export interface OpenAiTool {
  type: "function"
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

export interface ToolCallItem {
  id: string
  type: "function"
  function: {
    name: string
    arguments: string
  }
}

export type ChatTurn =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCallItem[] }
  | { role: "tool"; tool_call_id: string; content: string }

export interface AiUsageMetadata {
  promptTokens: number
  completionTokens: number
  reasoningTokens: number
  allowanceUsd: number | null
}

interface RawUsagePayload {
  prompt_tokens?: number
  completion_tokens?: number
  reasoning_tokens?: number
  completion_tokens_details?: {
    reasoning_tokens?: number
  }
}

interface RawOpenCodeMeta {
  allowance?: number | { cost_usd?: number; usd?: number; used?: number }
}

interface CompletionOptions {
  system: string
  messages: ChatTurn[]
  maxTokens: number
  effort?: ReasoningEffort
  tools?: OpenAiTool[]
  jsonMode?: boolean
  signal?: AbortSignal
  onUsage?: (usage: AiUsageMetadata) => void
}

export interface CompletionOutput {
  text: string
  finishReason: string | null
  toolCalls: ToolCallItem[]
  usage?: AiUsageMetadata
}

function parseAllowanceUsd(opencode?: RawOpenCodeMeta): number | null {
  const allowance = opencode?.allowance
  if (typeof allowance === "number" && Number.isFinite(allowance) && allowance >= 0) {
    return allowance
  }
  if (allowance && typeof allowance === "object") {
    const candidate = allowance.cost_usd ?? allowance.usd ?? allowance.used
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 0) {
      return candidate
    }
  }
  return null
}

function extractUsageMetadata(rawUsage?: RawUsagePayload, opencode?: RawOpenCodeMeta): AiUsageMetadata | undefined {
  const allowanceUsd = parseAllowanceUsd(opencode)
  if (!rawUsage && allowanceUsd === null) return undefined
  const promptTokens = Number(rawUsage?.prompt_tokens ?? 0)
  const completionTokens = Number(rawUsage?.completion_tokens ?? 0)
  const reasoningTokens = Number(
    rawUsage?.reasoning_tokens ?? rawUsage?.completion_tokens_details?.reasoning_tokens ?? 0,
  )
  return {
    promptTokens: Number.isFinite(promptTokens) && promptTokens > 0 ? promptTokens : 0,
    completionTokens: Number.isFinite(completionTokens) && completionTokens > 0 ? completionTokens : 0,
    reasoningTokens: Number.isFinite(reasoningTokens) && reasoningTokens > 0 ? reasoningTokens : 0,
    allowanceUsd,
  }
}

function stripJsonFences(raw: string) {
  const trimmed = raw.trim()
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  if (match) return match[1].trim()
  const firstBrace = trimmed.indexOf("{")
  const lastBrace = trimmed.lastIndexOf("}")
  if (firstBrace >= 0 && lastBrace > firstBrace) return trimmed.slice(firstBrace, lastBrace + 1)
  return trimmed
}

function buildPayload(options: CompletionOptions, stream: boolean) {
  const model = aiModel()
  if (!model) {
    throw new OpenCodeApiError("Missing AI_MODEL configuration", 503)
  }
  const effort: ReasoningEffort = options.effort ?? "low"
  return {
    model,
    messages: [{ role: "system", content: options.system }, ...options.messages],
    max_tokens: options.maxTokens,
    reasoning_effort: effort,
    ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
    ...(options.tools?.length ? { tools: options.tools, tool_choice: "auto" } : {}),
    stream,
    ...(stream ? { stream_options: { include_usage: true } } : {}),
  }
}

async function openCodeFetch(body: Record<string, unknown>, signal?: AbortSignal) {
  const key = aiApiKey()
  if (!key) throw new OpenCodeApiError("Missing API key", 503)

  const timeoutSignal = AbortSignal.timeout(85_000)
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal

  const response = await fetch(`${aiBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(body),
    signal: combinedSignal,
    cache: "no-store",
  })

  if (!response.ok) {
    throw new OpenCodeApiError(
      `OpenCode HTTP ${response.status}`,
      response.status,
      response.headers.get("x-request-id"),
    )
  }
  return response
}

/** Llamada directa sin streaming a OpenCode Go. */
export async function completeChat(options: CompletionOptions): Promise<CompletionOutput> {
  const response = await openCodeFetch(buildPayload(options, false), options.signal)
  const data = (await response.json()) as {
    choices?: {
      finish_reason?: string | null
      message?: {
        content?: string | null
        tool_calls?: ToolCallItem[]
      }
    }[]
    usage?: RawUsagePayload
    opencode?: RawOpenCodeMeta
  }
  const choice = data.choices?.[0]
  const usage = extractUsageMetadata(data.usage, data.opencode)
  if (usage) options.onUsage?.(usage)
  return {
    text: choice?.message?.content ?? "",
    finishReason: choice?.finish_reason ?? null,
    toolCalls: choice?.message?.tool_calls ?? [],
    usage,
  }
}

export async function completeStructuredWithUsage<T extends z.ZodType>(options: {
  schema: T
  schemaHint: string
  system: string
  userContent: string
  history?: { role: "user" | "assistant"; content: string }[]
  maxTokens: number
  effort?: ReasoningEffort
  signal?: AbortSignal
  onUsage?: (usage: AiUsageMetadata) => void
}): Promise<{ data: z.output<T>; usage?: AiUsageMetadata }> {
  const systemWithFormat = `${options.system}\n\nFORMATO DE SALIDA OBLIGATORIO:\nResponde únicamente con un objeto JSON válido que cumpla exactamente esta estructura, sin texto adicional ni bloques markdown:\n${options.schemaHint}`
  const turns: ChatTurn[] = [
    ...(options.history ?? []).map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: options.userContent },
  ]
  const out = await completeChat({
    system: systemWithFormat,
    messages: turns,
    maxTokens: options.maxTokens,
    effort: options.effort ?? "low",
    jsonMode: true,
    signal: options.signal,
    onUsage: options.onUsage,
  })
  if (out.finishReason === "length" || out.finishReason === "content_filter") {
    throw new Error("invalid-model-output")
  }
  const cleaned = stripJsonFences(out.text)
  const parsedJson: unknown = JSON.parse(cleaned)
  return {
    data: options.schema.parse(parsedJson),
    usage: out.usage,
  }
}

/** Llamada con salida JSON validada con Zod. */
export async function completeStructured<T extends z.ZodType>(options: {
  schema: T
  schemaHint: string
  system: string
  userContent: string
  history?: { role: "user" | "assistant"; content: string }[]
  maxTokens: number
  effort?: ReasoningEffort
  signal?: AbortSignal
  onUsage?: (usage: AiUsageMetadata) => void
}): Promise<z.output<T>> {
  const res = await completeStructuredWithUsage(options)
  return res.data
}

/** Llamada en streaming compatible con SSE OpenAI y soporte de tool_calls. */
export async function streamChat(
  options: CompletionOptions,
  onTextDelta: (delta: string) => void,
): Promise<CompletionOutput> {
  const response = await openCodeFetch(buildPayload(options, true), options.signal)
  if (!response.body) throw new Error("empty-stream")

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  let fullText = ""
  let finishReason: string | null = null
  let usage: AiUsageMetadata | undefined
  const toolMap = new Map<number, { id: string; name: string; arguments: string }>()

  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split("\n")
    buffer = lines.pop() ?? ""

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith("data:")) continue
      const payload = line.slice(5).trim()
      if (!payload || payload === "[DONE]") continue
      let chunk: {
        choices?: {
          finish_reason?: string | null
          delta?: {
            content?: string | null
            tool_calls?: {
              index?: number
              id?: string
              function?: { name?: string; arguments?: string }
            }[]
          }
        }[]
        usage?: RawUsagePayload
        opencode?: RawOpenCodeMeta
      }
      try {
        chunk = JSON.parse(payload)
      } catch {
        continue
      }

      const chunkUsage = extractUsageMetadata(chunk.usage, chunk.opencode)
      if (chunkUsage) {
        usage = {
          promptTokens: chunkUsage.promptTokens || usage?.promptTokens || 0,
          completionTokens: chunkUsage.completionTokens || usage?.completionTokens || 0,
          reasoningTokens: chunkUsage.reasoningTokens || usage?.reasoningTokens || 0,
          allowanceUsd: chunkUsage.allowanceUsd ?? usage?.allowanceUsd ?? null,
        }
      }

      const choice = chunk.choices?.[0]
      if (!choice) continue
      if (choice.finish_reason) finishReason = choice.finish_reason
      const delta = choice.delta
      if (delta?.content) {
        fullText += delta.content
        onTextDelta(delta.content)
      }
      if (delta?.tool_calls) {
        for (const call of delta.tool_calls) {
          const idx = call.index ?? 0
          const existing = toolMap.get(idx) ?? { id: call.id ?? `call_${idx}`, name: "", arguments: "" }
          if (call.id) existing.id = call.id
          if (call.function?.name) existing.name += call.function.name
          if (call.function?.arguments) existing.arguments += call.function.arguments
          toolMap.set(idx, existing)
        }
      }
    }
  }

  if (usage) options.onUsage?.(usage)

  const toolCalls: ToolCallItem[] = [...toolMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .filter(([, item]) => Boolean(item.name))
    .map(([, item]) => ({
      id: item.id,
      type: "function",
      function: { name: item.name, arguments: item.arguments || "{}" },
    }))

  return { text: fullText, finishReason, toolCalls, usage }
}

/** Registra un error sin contenido del CV ni del chat: solo clase y estado HTTP. */
export function logAiError(scope: string, err: unknown) {
  if (err instanceof OpenCodeApiError) {
    console.error(`[${scope}] error de proveedor IA`, { status: err.status, requestId: err.requestId })
  } else if (err instanceof Error) {
    console.error(`[${scope}] error`, { name: err.name })
  } else {
    console.error(`[${scope}] error desconocido`)
  }
}

export function isProviderBusy(err: unknown) {
  return err instanceof OpenCodeApiError && (err.status === 429 || err.status === 503 || err.status === 529)
}
