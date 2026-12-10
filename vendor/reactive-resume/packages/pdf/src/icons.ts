// MiApoyo: trazados de los íconos Phosphor (peso "regular", viewBox 0 0 256 256) para el PDF y el selector de íconos.
// Antes se empaquetaban los 1.512 íconos en sus 6 pesos (phosphor-icons-react-pdf/dynamic, ~8 MB de JS). Ahora se
// leen de un JSON estático generado por scripts/reactive-resume/pdf-icons.mjs, que se descarga una sola vez.
// El render del PDF es síncrono: hay que llamar a loadPdfIcons() antes de pdf(...).toBlob().

export type PdfIconPaths = Readonly<Record<string, string>>;

export const PDF_ICONS_PATH = "/vendor/pdf-icons/regular.json";

let iconPaths: PdfIconPaths | null = null;
let pending: Promise<PdfIconPaths> | null = null;

const readIconPaths = async (): Promise<PdfIconPaths> => {
	// Navegador y Web Worker: se pide al mismo origen (public/).
	if (typeof location !== "undefined" && typeof fetch === "function") {
		const response = await fetch(new URL(PDF_ICONS_PATH, location.origin));
		if (!response.ok) throw new Error(`No se pudieron cargar los íconos del PDF (${response.status}).`);
		return (await response.json()) as PdfIconPaths;
	}

	// Node (scripts de prueba que generan el PDF): se lee el archivo de public/ directamente.
	const { readFile } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "node:fs/promises");
	const { join } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "node:path");
	return JSON.parse(await readFile(join(process.cwd(), "public", PDF_ICONS_PATH), "utf8")) as PdfIconPaths;
};

/** Carga (una sola vez) los trazados de todos los íconos. Si falla, se puede reintentar. */
export const loadPdfIcons = (): Promise<PdfIconPaths> => {
	if (iconPaths) return Promise.resolve(iconPaths);

	pending ??= readIconPaths().then(
		(paths) => {
			iconPaths = paths;
			return paths;
		},
		(error: unknown) => {
			pending = null;
			throw error;
		},
	);

	return pending;
};

/** Igual que loadPdfIcons, pero sin lanzar: si los íconos no cargan, el PDF se genera sin ellos. */
export const ensurePdfIcons = async () => {
	try {
		await loadPdfIcons();
	} catch (error) {
		console.warn("[pdf] Íconos no disponibles; el PDF se genera sin ellos.", error);
	}
};

export const getLoadedPdfIcons = () => iconPaths;

export const getPdfIconPath = (name: string): string | undefined =>
	iconPaths && Object.hasOwn(iconPaths, name) ? iconPaths[name] : undefined;
