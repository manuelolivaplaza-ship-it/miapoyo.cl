// Puente entre el editor de Reactive Resume y MiApoyo. El editor original depende de su API
// (cuentas, guardado, enlaces públicos); en MiApoyo esas acciones las define la página que lo monta.
"use client";

import { createContext, type ReactNode, useContext } from "react";

export type BuilderHost = {
	/** Enlace del ícono de inicio del encabezado. */
	homeHref: string;
	homeLabel: string;
	/** Borra el borrador actual (equivale a «Eliminar» en Reactive Resume). */
	onDelete: () => void;
	/** Acciones de MiApoyo que se agregan al encabezado (descargar, mis datos…). */
	headerActions?: ReactNode;
	/** Secciones de MiApoyo que van al comienzo de la barra derecha (asistente, revisión…). */
	rightSections?: { id: string; title: string; icon: ReactNode; content: ReactNode }[];
	/** Elemento flotante sobre el lienzo. */
	artboardOverlay?: ReactNode;
	/** Chat del asistente: ocupa la barra derecha cuando está en modo «chat». */
	chat?: ReactNode;
};

const HostContext = createContext<BuilderHost | null>(null);

export function BuilderHostProvider({ value, children }: { value: BuilderHost; children: ReactNode }) {
	return <HostContext.Provider value={value}>{children}</HostContext.Provider>;
}

export function useBuilderHost(): BuilderHost {
	const host = useContext(HostContext);
	if (!host) throw new Error("BuilderHostProvider is required.");
	return host;
}
