// Sustituto de "@lingui/core/macro": t``, msg`` y plural() resueltos contra el catálogo en español.
import type { MessageDescriptor } from "./lingui-core"
import { pluralize, translateParts } from "./i18n"

function isTemplate(value: unknown): value is TemplateStringsArray {
	return Array.isArray(value) && "raw" in (value as object)
}

export function t(strings: TemplateStringsArray | MessageDescriptor | string, ...values: unknown[]): string {
	if (isTemplate(strings)) return translateParts(strings, values)
	if (typeof strings === "string") return translateParts([strings], [])
	return translateParts([strings.message ?? strings.id ?? ""], [])
}

export function msg(strings: TemplateStringsArray | MessageDescriptor, ...values: unknown[]): MessageDescriptor {
	if (!isTemplate(strings)) return { ...strings, message: strings.message ? translateParts([strings.message], []) : strings.message }
	const message = translateParts(strings, values)
	const source = strings.reduce((text, part, index) => text + part + (index < values.length ? String(values[index] ?? "") : ""), "")
	return { id: message, message, source }
}

export const defineMessage = msg

export function plural(value: number, forms: { one?: string; other: string; [key: string]: string | undefined }): string {
	return pluralize(value, forms)
}
