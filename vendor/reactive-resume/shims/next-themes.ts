// MiApoyo no tiene modo oscuro: el Toaster de Reactive Resume siempre usa el tema claro.
export function useTheme() {
	return { theme: "light", resolvedTheme: "light", setTheme: (_theme: string) => {} }
}
