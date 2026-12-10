import type { ResumeData } from "@reactive-resume/schema/resume/data";

/** Builds a DOCX file from resume data and returns it as a Blob. */
// MiApoyo: `docx` (y su jszip) se descargan solo al exportar a Word, no con el editor.
export async function buildDocx(data: ResumeData): Promise<Blob> {
	const [{ Packer }, { buildDocument }] = await Promise.all([import("docx"), import("./builder")]);
	const doc = buildDocument(data);
	return Packer.toBlob(doc);
}
