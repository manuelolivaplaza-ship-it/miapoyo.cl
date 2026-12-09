import { t } from "@lingui/core/macro";
import { FloppyDiskIcon } from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { type RefObject, Suspense, useEffect, useRef } from "react";
import { TransformComponent, TransformWrapper, useControls } from "react-zoom-pan-pinch";
import { toast } from "sonner";
import { LoadingScreen } from "@rr-web/components/layout/loading-screen";
import { ResumePreview } from "@rr-web/components/resume/preview";
import { DEFAULT_PDF_PAGE_SIZE } from "@rr-web/components/resume/preview.shared";
import { BuilderDock } from "./dock";

// MiApoyo: cuando cambia el ancho del lienzo (se abre el chat, se arrastra un panel) la hoja se
// vuelve a centrar con un zoom que la deja entera a la vista.
function AutoFit({ target }: { target: RefObject<HTMLDivElement | null> }) {
	const { centerView } = useControls();

	useEffect(() => {
		const element = target.current;
		if (!element) return;
		let width = 0;
		let timer = 0;
		// Se espera a que el ancho deje de cambiar (paneles animándose) antes de centrar.
		const observer = new ResizeObserver(([entry]) => {
			const next = entry.contentRect.width;
			window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				if (Math.abs(next - width) < 4) return;
				width = next;
				// En teléfonos el papel usa casi todo el ancho (16 px por lado).
				const gutter = window.innerWidth < 768 ? 32 : 72;
				const scale = Math.min(0.9, Math.max(0.3, (next - gutter) / DEFAULT_PDF_PAGE_SIZE.width));
				centerView(scale, 200);
			}, 160);
		});
		observer.observe(element);
		return () => {
			window.clearTimeout(timer);
			observer.disconnect();
		};
	}, [centerView, target]);

	return null;
}

export function PreviewPage() {
	const area = useRef<HTMLDivElement>(null);

	useHotkey("Mod+S", () => {
		toast.info(t`Your changes are saved automatically.`, { id: "auto-save", icon: <FloppyDiskIcon /> });
	});

	return (
		<Suspense fallback={<LoadingScreen />}>
			{/* MiApoyo: el lienzo ocupa su panel (no toda la ventana) para dejar espacio al chat. */}
			<div ref={area} className="absolute inset-0 bg-muted">
				<TransformWrapper
					centerOnInit
					maxScale={6}
					minScale={0.3}
					initialScale={0.6}
					limitToBounds={false}
					wheel={{ step: 0.001 }}
				>
					<TransformComponent wrapperClass="h-full! w-full!" contentClass="w-max! h-max!">
						<ResumePreview pageGap="2rem" showPageNumbers />
					</TransformComponent>

					<AutoFit target={area} />
					<BuilderDock />
				</TransformWrapper>
			</div>
		</Suspense>
	);
}
