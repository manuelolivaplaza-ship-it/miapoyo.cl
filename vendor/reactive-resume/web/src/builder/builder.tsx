// Editor de Reactive Resume montado en una página de Next.js (MiApoyo).
// Reemplaza a routes/builder/$resumeId/route.tsx e index.tsx del proyecto original: mismos paneles
// redimensionables, encabezado, barras laterales, lienzo y dock. La disposición de los paneles se
// guarda en el navegador en vez de una cookie del servidor.
"use client";

import type { IconProps } from "@phosphor-icons/react";
import type { Layout } from "react-resizable-panels";
import type { Resume } from "@rr-web/components/resume/use-resume";
import type { BuilderHost } from "@rr-web/host";
import type { BuilderLayout } from "./-store/sidebar";
import { IconContext } from "@phosphor-icons/react";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import { DirectionProvider } from "@reactive-resume/ui/components/direction";
import { ResizableGroup, ResizablePanel, ResizableSeparator } from "@reactive-resume/ui/components/resizable";
import { Toaster } from "@reactive-resume/ui/components/sonner";
import { TooltipProvider } from "@reactive-resume/ui/components/tooltip";
import { useInitializeResumeStore, useResumeCleanup, useResumeStore } from "@rr-web/components/resume/use-resume";
import { DialogManager } from "@rr-web/dialogs/manager";
import { BuilderHostProvider, useBuilderHost } from "@rr-web/host";
import { ConfirmDialogProvider } from "@rr-web/hooks/use-confirm";
import { useIsMobile } from "@rr-web/hooks/use-mobile";
import { PromptDialogProvider } from "@rr-web/hooks/use-prompt";
import { BuilderHeader } from "./-components/header";
import { PreviewPage } from "./-components/preview-page";
import { BuilderSidebarLeft } from "./-sidebar/left";
import { BuilderSidebarRight } from "./-sidebar/right";
import {
	DEFAULT_BUILDER_LAYOUT,
	mapPanelLayoutToBuilderLayout,
	parseBuilderLayoutCookie,
	useBuilderSidebar,
	useBuilderSidebarStore,
} from "./-store/sidebar";

const LAYOUT_STORAGE_KEY = "miapoyo:rr-builder-layout";

function readStoredLayout(): BuilderLayout {
	try {
		return parseBuilderLayoutCookie(window.localStorage.getItem(LAYOUT_STORAGE_KEY));
	} catch {
		return DEFAULT_BUILDER_LAYOUT;
	}
}

type ReactiveResumeBuilderProps = {
	/** CV con el que parte el editor (se lee una sola vez al montar). */
	initialResume: Resume;
	host: BuilderHost;
};

export function ReactiveResumeBuilder({ initialResume, host }: ReactiveResumeBuilderProps) {
	const iconContextValue = useMemo<IconProps>(() => ({ size: 16, weight: "regular" }), []);

	return (
		<MotionConfig reducedMotion="user">
			<IconContext.Provider value={iconContextValue}>
				<HotkeysProvider>
					<DirectionProvider>
						<TooltipProvider>
							<ConfirmDialogProvider>
								<PromptDialogProvider>
									<BuilderHostProvider value={host}>
										<BuilderRoot initialResume={initialResume} />
										<DialogManager />
									</BuilderHostProvider>
									<Toaster richColors position="bottom-right" />
								</PromptDialogProvider>
							</ConfirmDialogProvider>
						</TooltipProvider>
					</DirectionProvider>
				</HotkeysProvider>
			</IconContext.Provider>
		</MotionConfig>
	);
}

function BuilderRoot({ initialResume }: { initialResume: Resume }) {
	const initializeResumeStore = useInitializeResumeStore();
	const isReady = useResumeStore((state) => state.isReady);
	const initialRef = useRef(initialResume);

	useResumeCleanup();

	useEffect(() => {
		initializeResumeStore(initialRef.current);
	}, [initializeResumeStore]);

	if (!isReady) return null;

	return <BuilderLayoutShell />;
}

function BuilderLayoutShell() {
	const isMobile = useIsMobile();
	const { artboardOverlay } = useBuilderHost();
	const [initialLayout] = useState<BuilderLayout>(() =>
		typeof window === "undefined" ? DEFAULT_BUILDER_LAYOUT : readStoredLayout(),
	);

	const leftSidebarRef = usePanelRef();
	const rightSidebarRef = usePanelRef();

	const setLeftSidebar = useBuilderSidebarStore((state) => state.setLeftSidebar);
	const setRightSidebar = useBuilderSidebarStore((state) => state.setRightSidebar);
	const setLayout = useBuilderSidebarStore((state) => state.setLayout);

	const { maxSidebarSize, collapsedSidebarSize } = useBuilderSidebar((state) => ({
		maxSidebarSize: state.maxSidebarSize,
		collapsedSidebarSize: state.collapsedSidebarSize,
	}));

	useEffect(() => {
		setLayout(initialLayout);
	}, [initialLayout, setLayout]);

	const onLayoutChanged = (layout: Layout) => {
		const nextLayout = mapPanelLayoutToBuilderLayout(layout);
		setLayout(nextLayout);
		if (isMobile) return;
		try {
			window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(nextLayout));
		} catch {
			// Sin almacenamiento local: la disposición vuelve a la predeterminada en la próxima visita.
		}
	};

	useEffect(() => {
		if (!leftSidebarRef || !rightSidebarRef) return;

		setLeftSidebar(leftSidebarRef);
		setRightSidebar(rightSidebarRef);
	}, [leftSidebarRef, rightSidebarRef, setLeftSidebar, setRightSidebar]);

	const sidebarMinSize = isMobile ? "0%" : `${collapsedSidebarSize * 2}px`;
	const sidebarCollapsedSize = isMobile ? "0%" : `${collapsedSidebarSize}px`;
	const leftSidebarSize = isMobile ? "0%" : `${initialLayout.left}%`;
	const rightSidebarSize = isMobile ? "0%" : `${initialLayout.right}%`;
	const artboardSize = isMobile ? "100%" : `${initialLayout.artboard}%`;

	return (
		<div data-app-workspace className="rr-builder relative flex h-svh flex-col overflow-hidden">
			<BuilderHeader />

			<ResizableGroup orientation="horizontal" className="mt-14 flex-1" onLayoutChanged={onLayoutChanged}>
				<ResizablePanel
					collapsible
					id="left"
					panelRef={leftSidebarRef}
					maxSize={maxSidebarSize}
					minSize={sidebarMinSize}
					collapsedSize={sidebarCollapsedSize}
					defaultSize={leftSidebarSize}
					className="relative z-20 h-[calc(100svh-3.5rem)]"
				>
					<BuilderSidebarLeft />
				</ResizablePanel>
				<ResizableSeparator withHandle className="z-50 border-s" />
				<ResizablePanel id="artboard" defaultSize={artboardSize} className="relative h-[calc(100svh-3.5rem)]">
					<div className="flex h-full">
						<div className="relative min-w-0 flex-1">
							<PreviewPage />
						</div>
						{artboardOverlay}
					</div>
				</ResizablePanel>
				<ResizableSeparator withHandle className="z-50 border-e" />
				<ResizablePanel
					collapsible
					id="right"
					panelRef={rightSidebarRef}
					maxSize={maxSidebarSize}
					minSize={sidebarMinSize}
					collapsedSize={sidebarCollapsedSize}
					defaultSize={rightSidebarSize}
					className="relative z-20 h-[calc(100svh-3.5rem)]"
				>
					<BuilderSidebarRight />
				</ResizablePanel>
			</ResizableGroup>
		</div>
	);
}
