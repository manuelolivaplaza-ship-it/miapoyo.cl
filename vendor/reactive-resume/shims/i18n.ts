// Traducción en tiempo de ejecución para el código de Reactive Resume dentro de MiApoyo.
// El proyecto original usa las macros de Lingui, que se compilan con un plugin de Babel/SWC.
// Aquí las macros (t``, msg``, plural, <Trans>, <Plural>) se resuelven contra la traducción
// oficial al español (es-catalog.json, generado desde es-ES.po), comparando la forma del
// mensaje: el texto fijo igual y cada variable en el mismo lugar.
import catalog from "./es-catalog.json"

const MARK = "\u0000"
const PLACEHOLDER = /\{([\w.]+)\}/g
const norm = (text: string) => text.replace(/\s+/g, " ").trim()

type Entry = { names: string[]; translation: string }

const byShape = new Map<string, Entry>()
const plurals = new Map<string, string>()

for (const [id, translation] of Object.entries(catalog as Record<string, string>)) {
	const plural = id.match(/^\{[\w.]+, plural, (.*)\}$/)
	if (plural) {
		plurals.set(norm(plural[1]), translation)
		continue
	}
	const names: string[] = []
	const shape = norm(id).replace(PLACEHOLDER, (_, name: string) => {
		names.push(name)
		return MARK
	})
	byShape.set(shape, { names, translation })
}

export function lookup(shape: string): Entry | undefined {
	return byShape.get(norm(shape))
}

/** Sustituye los marcadores {nombre} de la traducción con los valores en el orden del original. */
export function fill(entry: Entry, values: unknown[]): string {
	return entry.translation.replace(PLACEHOLDER, (match, name: string) => {
		const index = entry.names.indexOf(name)
		return index >= 0 ? String(values[index] ?? "") : match
	})
}

export function translateParts(parts: readonly string[], values: unknown[]): string {
	const entry = lookup(parts.join(MARK))
	if (entry) return fill(entry, values)
	return parts.reduce((text, part, index) => text + part + (index < values.length ? String(values[index] ?? "") : ""), "")
}

export function translateText(text: string): string {
	const entry = lookup(text)
	return entry ? entry.translation : text
}

type PluralForms = { one?: string; other: string; zero?: string; [key: string]: string | undefined }

export function pluralize(value: number, forms: PluralForms): string {
	const key = norm(
		Object.entries(forms)
			.filter(([form]) => form !== "value")
			.map(([form, text]) => `${form} {${text}}`)
			.join(" "),
	)
	const translated = plurals.get(key)
	const branch = (source: string, form: string) => source.match(new RegExp(`(?:^|\\s)${form} \\{([^}]*)\\}`))?.[1]
	const form = value === 1 ? "one" : "other"
	const text = translated ? (branch(translated, form) ?? branch(translated, "other")) : (forms[form] ?? forms.other)
	return (text ?? "").replace(/#/g, String(value))
}

export { MARK }
