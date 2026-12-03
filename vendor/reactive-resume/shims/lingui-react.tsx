// Sustituto de "@lingui/react" (solo español).
import type { ReactNode } from "react"
import { i18n } from "./lingui-core"
import { t } from "./lingui-core-macro"

export function useLingui() {
	return { i18n, t, _: i18n._ }
}

export function I18nProvider({ children }: { i18n?: unknown; children: ReactNode }) {
	return <>{children}</>
}
