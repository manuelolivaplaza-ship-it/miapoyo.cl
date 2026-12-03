// Sustituto de "@lingui/core" para el código de Reactive Resume en MiApoyo (solo español).
import { translateText } from "./i18n"

/** `source` guarda el texto original en inglés (lo usa el PDF cuando el documento va en inglés). */
export type MessageDescriptor = { id?: string; message?: string; source?: string; comment?: string; context?: string; values?: Record<string, unknown> }
export type Messages = Record<string, string>

function translate(descriptor: MessageDescriptor | string, values?: Record<string, unknown>): string {
	let text = typeof descriptor === "string" ? translateText(descriptor) : (descriptor.message ?? descriptor.id ?? "")
	const merged = { ...(typeof descriptor === "string" ? {} : descriptor.values), ...values }
	text = text.replace(/\{([\w.]+)\}/g, (match, name: string) => (name in merged ? String(merged[name]) : match))
	return text
}

export const i18n = {
	locale: "es-ES",
	_: translate,
	t: translate,
	load: (_locale?: unknown, _messages?: unknown) => {},
	activate: (_locale?: unknown) => {},
	on: (_event: string, _listener: () => void) => () => {},
}

export type I18n = typeof i18n

export function setupI18n(_options?: unknown): I18n {
	return i18n
}
