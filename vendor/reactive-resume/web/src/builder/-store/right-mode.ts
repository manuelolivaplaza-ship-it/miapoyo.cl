// MiApoyo: la barra derecha muestra el chat del asistente o las secciones de diseño de Reactive
// Resume. `pulse` marca en el riel de íconos la sección que acaba de cambiar el asistente.
import { create } from "zustand/react";

type RightMode = "chat" | "panel";

type RightModeState = {
	mode: RightMode;
	pulse: { targets: string[]; at: number };
	setMode: (mode: RightMode) => void;
	setPulse: (targets: string[]) => void;
};

export const useRightModeStore = create<RightModeState>((set) => ({
	mode: "chat",
	pulse: { targets: [], at: 0 },
	setMode: (mode) => set({ mode }),
	setPulse: (targets) => set({ pulse: { targets, at: Date.now() } }),
}));
