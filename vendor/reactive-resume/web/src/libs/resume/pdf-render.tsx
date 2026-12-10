// MiApoyo: render del PDF con @react-pdf en el hilo actual (Web Worker, respaldo en el hilo principal o Node).
// No importar estáticamente desde la interfaz: pasa por createResumePdfBlob (pdf-document.tsx).
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { Template } from "@reactive-resume/schema/templates";
import { pdf } from "@react-pdf/renderer";
import { ResumeDocument } from "@reactive-resume/pdf/document";
import { ensurePdfIcons } from "@reactive-resume/pdf/icons";
import { createSectionTitleResolverForLocale } from "./section-title-locale";

const createLocalizedResumeDocument = async (data: ResumeData, template?: Template) => {
	const sectionTitleResolver = await createSectionTitleResolverForLocale(data.metadata.page.locale);

	return (
		<ResumeDocument
			data={data}
			template={template ?? data.metadata.template}
			resolveSectionTitle={sectionTitleResolver}
		/>
	);
};

export const renderResumePdfBlob = async (data: ResumeData, template?: Template) => {
	const [document] = await Promise.all([createLocalizedResumeDocument(data, template), ensurePdfIcons()]);
	return pdf(document).toBlob();
};
