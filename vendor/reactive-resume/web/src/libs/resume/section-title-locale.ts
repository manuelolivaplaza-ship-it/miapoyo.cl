// MiApoyo: títulos de sección del PDF en español (catálogo de la interfaz) o en el inglés original.
// Para otros idiomas del documento se usan los títulos en inglés de Reactive Resume.
import type { SectionTitleResolver } from "@reactive-resume/pdf/section-title";
import { i18n } from "@lingui/core";
import { useMemo } from "react";
import { createSectionTitleResolver } from "./section-title";

const english = { _: (descriptor: { source?: string; message?: string }) => descriptor.source ?? descriptor.message ?? "" };

export const createSectionTitleResolverForLocale = async (locale: string): Promise<SectionTitleResolver> => {
	return locale.toLowerCase().startsWith("es") ? createSectionTitleResolver(i18n) : createSectionTitleResolver(english);
};

export const useSectionTitleResolver = (locale?: string) => {
	return useMemo<SectionTitleResolver | null>(() => {
		if (!locale) return null;
		return locale.toLowerCase().startsWith("es") ? createSectionTitleResolver(i18n) : createSectionTitleResolver(english);
	}, [locale]);
};
