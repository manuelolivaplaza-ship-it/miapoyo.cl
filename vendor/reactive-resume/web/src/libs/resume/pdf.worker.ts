// MiApoyo: genera el PDF del CV fuera del hilo principal. Recibe los datos del CV y devuelve los bytes del PDF.
// Las tipografías (fonts.gstatic.com) y los íconos se registran/cargan aquí mismo, una vez por worker.
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { Template } from "@reactive-resume/schema/templates";
import { renderResumePdfBlob } from "./pdf-render";

export type PdfWorkerRequest = { id: number; data: ResumeData; template?: Template };
export type PdfWorkerResponse = { id: number; ok: true; buffer: ArrayBuffer } | { id: number; ok: false; error: string };

type WorkerScope = {
	onmessage: ((event: MessageEvent<PdfWorkerRequest>) => void) | null;
	postMessage: (message: PdfWorkerResponse, transfer?: Transferable[]) => void;
};

const scope = self as unknown as WorkerScope;

// Un render a la vez: @react-pdf comparte estado global (tipografías registradas).
let queue: Promise<void> = Promise.resolve();

scope.onmessage = (event) => {
	const { id, data, template } = event.data;

	queue = queue.then(async () => {
		try {
			const blob = await renderResumePdfBlob(data, template);
			const buffer = await blob.arrayBuffer();
			scope.postMessage({ id, ok: true, buffer }, [buffer]);
		} catch (error) {
			scope.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
		}
	});
};
