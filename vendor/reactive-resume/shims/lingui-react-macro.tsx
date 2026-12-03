// Sustituto de "@lingui/react/macro": <Trans> y <Plural> resueltos en tiempo de ejecución.
//
// <Trans> arma el mensaje como lo hace Lingui: texto fijo, variables como {…} y cada elemento
// hijo como <n>…</n>, numerados en orden de aparición. En tiempo de ejecución un texto fijo y una
// variable de tipo string se ven iguales, así que se prueban las combinaciones (pocas) hasta
// encontrar la forma que existe en el catálogo. Si no existe, se muestra el original.
import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react"
import { lookup, MARK, pluralize } from "./i18n"

type TextToken = { kind: "text"; value: string; id: number }
type Token = TextToken | { kind: "value"; value: unknown } | { kind: "element"; index: number; element: ReactElement; children: Token[] }

function tokenize(children: ReactNode, counter: { element: number; text: number }): Token[] {
	const tokens: Token[] = []
	Children.forEach(children, (child) => {
		if (child == null || typeof child === "boolean") return
		if (typeof child === "string") tokens.push({ kind: "text", value: child, id: counter.text++ })
		else if (typeof child === "number" || typeof child === "bigint") tokens.push({ kind: "value", value: child })
		else if (isValidElement(child)) {
			const index = counter.element++
			const inner = (child.props as { children?: ReactNode }).children
			tokens.push({ kind: "element", index, element: child, children: inner == null ? [] : tokenize(inner, counter) })
		}
	})
	return tokens
}

function shapeOf(tokens: Token[], asValue: (token: TextToken) => boolean, values: unknown[]): string {
	return tokens
		.map((token) => {
			if (token.kind === "text") {
				if (!asValue(token)) return token.value
				values.push(token.value)
				return MARK
			}
			if (token.kind === "value") {
				values.push(token.value)
				return MARK
			}
			return token.children.length
				? `<${token.index}>${shapeOf(token.children, asValue, values)}</${token.index}>`
				: `<${token.index}/>`
		})
		.join("")
}

function collectElements(tokens: Token[], map: Map<number, ReactElement>) {
	for (const token of tokens) {
		if (token.kind !== "element") continue
		map.set(token.index, token.element)
		collectElements(token.children, map)
	}
}

const PART = /<(\d+)>|<\/(\d+)>|<(\d+)\/>|\{([\w.]+)\}/g

function render(translation: string, names: string[], values: unknown[], elements: Map<number, ReactElement>): ReactNode[] {
	type Frame = { index: number | null; nodes: ReactNode[] }
	const stack: Frame[] = [{ index: null, nodes: [] }]
	let last = 0
	let key = 0
	for (const match of translation.matchAll(PART)) {
		const top = stack[stack.length - 1]
		if (match.index > last) top.nodes.push(translation.slice(last, match.index))
		last = match.index + match[0].length
		const [, open, close, single, name] = match
		if (open !== undefined) stack.push({ index: Number(open), nodes: [] })
		else if (close !== undefined && stack.length > 1) {
			const frame = stack.pop() as Frame
			const element = elements.get(frame.index as number)
			const parent = stack[stack.length - 1]
			parent.nodes.push(element ? cloneElement(element, { key: key++ }, ...frame.nodes) : frame.nodes)
		} else if (single !== undefined) {
			const element = elements.get(Number(single))
			if (element) top.nodes.push(cloneElement(element, { key: key++ }))
		} else if (name !== undefined) {
			const position = names.indexOf(name)
			top.nodes.push(position >= 0 ? (values[position] as ReactNode) : match[0])
		}
	}
	if (last < translation.length) stack[stack.length - 1].nodes.push(translation.slice(last))
	return stack[0].nodes
}

export function Trans({ children }: { children?: ReactNode; id?: string; comment?: string; context?: string }) {
	const tokens = tokenize(children, { element: 0, text: 0 })
	const texts: TextToken[] = []
	const walk = (list: Token[]) => {
		for (const token of list) {
			if (token.kind === "text") texts.push(token)
			else if (token.kind === "element") walk(token.children)
		}
	}
	walk(tokens)

	// Combinaciones de textos tratados como variables, empezando por «ninguno».
	const limit = texts.length <= 8 ? 1 << texts.length : 1
	const masks = Array.from({ length: limit }, (_, mask) => mask).sort(
		(a, b) => a.toString(2).replace(/0/g, "").length - b.toString(2).replace(/0/g, "").length,
	)
	for (const mask of masks) {
		const values: unknown[] = []
		const shape = shapeOf(tokens, (token) => Boolean(mask & (1 << texts.indexOf(token))), values)
		const entry = lookup(shape)
		if (!entry) continue
		const elements = new Map<number, ReactElement>()
		collectElements(tokens, elements)
		return <Fragment>{render(entry.translation, entry.names, values, elements)}</Fragment>
	}
	return <Fragment>{children}</Fragment>
}

export function Plural({ value, ...forms }: { value: number; one?: string; other: string; zero?: string; [form: string]: unknown }) {
	return <Fragment>{pluralize(value, forms as { other: string })}</Fragment>
}

export { t, msg, plural } from "./lingui-core-macro"
