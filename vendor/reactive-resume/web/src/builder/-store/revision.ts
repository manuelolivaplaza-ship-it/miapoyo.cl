// MiApoyo: los formularios de las barras laterales leen el CV solo al montarse. Cuando el CV cambia
// desde afuera (asistente, deshacer, rehacer) se sube `revision` para volver a montarlos con los
// valores nuevos, y `highlight` marca qué secciones destacar en el panel.
import { create } from "zustand/react";

type RevisionState = {
	revision: number;
	highlight: { targets: string[]; at: number };
	bump: (targets?: string[]) => void;
};

export const useRevisionStore = create<RevisionState>((set) => ({
	revision: 0,
	highlight: { targets: [], at: 0 },
	bump: (targets = []) =>
		set((state) => ({ revision: state.revision + 1, highlight: { targets, at: targets.length ? Date.now() : state.highlight.at } })),
}));

/** Clase para destacar una sección durante unos segundos después de un cambio externo. */
export function useSectionHighlight(id: string) {
	return useRevisionStore((state) => state.highlight.targets.includes(id) && Date.now() - state.highlight.at < 2500);
}
