// MiApoyo: punto único para generar el PDF del CV (vista previa, descargas, vitrinas y pruebas en Node).
// En el navegador el PDF se genera en un Web Worker (pdf.worker.ts) para no congelar la página: @react-pdf tarda
// segundos por documento. Si el worker no se puede crear o falla, se genera en el hilo principal como antes.
// Este módulo no importa @react-pdf: el motor solo se descarga en el hilo principal si hace falta el respaldo.
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { Template } from "@reactive-resume/schema/templates";
import type { PdfWorkerRequest, PdfWorkerResponse } from "./pdf.worker";

const WORKER_TIMEOUT_MS = 60_000;

class PdfWorkerUnavailableError extends Error {}

type PendingRender = {
	resolve: (blob: Blob) => void;
	reject: (error: unknown) => void;
	timer: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
let workerDisabled = false;
let nextRequestId = 0;
const pendingRenders = new Map<number, PendingRender>();

const disablePdfWorker = (reason: unknown) => {
	if (!workerDisabled) console.warn("[pdf] El PDF se generará en el hilo principal.", reason);

	workerDisabled = true;
	worker?.terminate();
	worker = null;

	for (const pendingRender of pendingRenders.values()) {
		clearTimeout(pendingRender.timer);
		pendingRender.reject(new PdfWorkerUnavailableError("Worker del PDF no disponible."));
	}

	pendingRenders.clear();
};

const getPdfWorker = () => {
	if (workerDisabled || typeof window === "undefined" || typeof Worker === "undefined") return null;
	if (worker) return worker;

	try {
		worker = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module", name: "pdf-cv" });
	} catch (error) {
		disablePdfWorker(error);
		return null;
	}

	worker.onmessage = (event: MessageEvent<PdfWorkerResponse>) => {
		const response = event.data;
		const pendingRender = pendingRenders.get(response.id);
		if (!pendingRender) return;

		pendingRenders.delete(response.id);
		clearTimeout(pendingRender.timer);

		if (response.ok) pendingRender.resolve(new Blob([response.buffer], { type: "application/pdf" }));
		else pendingRender.reject(new Error(response.error));
	};
	worker.onerror = (event) => {
		event.preventDefault();
		disablePdfWorker(event.message || "error al cargar el worker");
	};
	worker.onmessageerror = () => disablePdfWorker("mensaje ilegible del worker");

	return worker;
};

const renderInPdfWorker = (pdfWorker: Worker, data: ResumeData, template?: Template) =>
	new Promise<Blob>((resolve, reject) => {
		const id = ++nextRequestId;
		const timer = setTimeout(() => disablePdfWorker("tiempo de espera agotado"), WORKER_TIMEOUT_MS);

		pendingRenders.set(id, { resolve, reject, timer });

		try {
			pdfWorker.postMessage({ id, data, template } satisfies PdfWorkerRequest);
		} catch (error) {
			// Datos que no se pueden clonar hacia el worker: se usa el hilo principal solo para este PDF.
			pendingRenders.delete(id);
			clearTimeout(timer);
			reject(new PdfWorkerUnavailableError(error instanceof Error ? error.message : String(error)));
		}
	});

const renderOnMainThread = async (data: ResumeData, template?: Template) => {
	const { renderResumePdfBlob } = await import("./pdf-render");
	return renderResumePdfBlob(data, template);
};

export const createResumePdfBlob = async (data: ResumeData, template?: Template): Promise<Blob> => {
	const pdfWorker = getPdfWorker();
	if (!pdfWorker) return renderOnMainThread(data, template);

	try {
		return await renderInPdfWorker(pdfWorker, data, template);
	} catch (error) {
		if (error instanceof PdfWorkerUnavailableError) return renderOnMainThread(data, template);

		// El worker falló con estos datos. Si el hilo principal sí puede, el problema es del worker: se deja de usar.
		const blob = await renderOnMainThread(data, template);
		disablePdfWorker(error);
		return blob;
	}
};
