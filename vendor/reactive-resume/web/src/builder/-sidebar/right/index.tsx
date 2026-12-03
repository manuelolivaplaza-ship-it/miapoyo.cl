import type { RightSidebarSection } from "@rr-web/libs/resume/section";
import { CaretDownIcon, ChatCircleTextIcon } from "@phosphor-icons/react";
import { Fragment, useCallback, useRef, useState } from "react";
import { match } from "ts-pattern";
import { Button } from "@reactive-resume/ui/components/button";
import { ScrollArea } from "@reactive-resume/ui/components/scroll-area";
import { Separator } from "@reactive-resume/ui/components/separator";
import { cn } from "@reactive-resume/utils/style";
import { Copyright } from "@rr-web/components/ui/copyright";
import { useBuilderHost } from "@rr-web/host";
import { getSectionIcon, getSectionTitle, rightSidebarSections } from "@rr-web/libs/resume/section";
import { BuilderSidebarEdge } from "../../-components/edge";
import { useRevisionStore } from "../../-store/revision";
import { useRightModeStore } from "../../-store/right-mode";
import { useBuilderSidebar } from "../../-store/sidebar";
import { DesignSectionBuilder } from "./sections/design";
import { ExportSectionBuilder } from "./sections/export";
import { InformationSectionBuilder } from "./sections/information";
import { LayoutSectionBuilder } from "./sections/layout";
import { NotesSectionBuilder } from "./sections/notes";
import { PageSectionBuilder } from "./sections/page";
import { TemplateSectionBuilder } from "./sections/template";
import { TypographySectionBuilder } from "./sections/typography";

function getSectionComponent(type: RightSidebarSection) {
	return match(type)
		.with("template", () => <TemplateSectionBuilder />)
		.with("layout", () => <LayoutSectionBuilder />)
		.with("typography", () => <TypographySectionBuilder />)
		.with("design", () => <DesignSectionBuilder />)
		.with("page", () => <PageSectionBuilder />)
		.with("notes", () => <NotesSectionBuilder />)
		.with("export", () => <ExportSectionBuilder />)
		.with("information", () => <InformationSectionBuilder />)
		.with("sharing", "statistics", "analysis", () => null)
		.exhaustive();
}

// MiApoyo: secciones propias (asistente, revisión) con el mismo formato que las de Reactive Resume.
function HostSection({ id, title, icon, children }: { id: string; title: string; icon: React.ReactNode; children: React.ReactNode }) {
	const [open, setOpen] = useState(true);
	return (
		<section id={`sidebar-${id}`} className="space-y-4">
			<div className="flex items-center">
				<Button size="icon" variant="ghost" className="me-2" aria-expanded={open} aria-label={title} onClick={() => setOpen(!open)}>
					<CaretDownIcon className={cn("transition-transform duration-200", !open && "-rotate-90")} />
				</Button>
				<div className="flex flex-1 items-center gap-x-4">
					{icon}
					<h2 className="line-clamp-1 font-bold text-2xl tracking-tight">{title}</h2>
				</div>
			</div>
			{open && children}
		</section>
	);
}

export function BuilderSidebarRight() {
	const scrollAreaRef = useRef<HTMLDivElement | null>(null);
	const { rightSections = [], chat } = useBuilderHost();
	const revision = useRevisionStore((state) => state.revision);
	const mode = useRightModeStore((state) => state.mode);
	const showChat = Boolean(chat) && mode === "chat";

	return (
		<>
			<SidebarEdge scrollAreaRef={scrollAreaRef} />

			{/* MiApoyo: la barra derecha muestra el chat del asistente o las secciones de diseño. */}
			{showChat ? (
				<div className="h-[calc(100svh-3.5rem)] overflow-hidden bg-background sm:me-12">{chat}</div>
			) : (
				<ScrollArea
					ref={scrollAreaRef}
					className="@container h-[calc(100svh-3.5rem)] overflow-hidden bg-background sm:me-12"
				>
					<div key={revision} className="space-y-4 p-4">
						{rightSections.map((section) => (
							<Fragment key={section.id}>
								<HostSection id={section.id} title={section.title} icon={section.icon}>
									{section.content}
								</HostSection>
								<Separator />
							</Fragment>
						))}

						{rightSidebarSections.map((section) => (
							<Fragment key={section}>
								{getSectionComponent(section)}
								<Separator />
							</Fragment>
						))}

						<Copyright className="mx-auto py-2 text-center" />
					</div>
				</ScrollArea>
			)}
		</>
	);
}

type SidebarEdgeProps = {
	scrollAreaRef: React.RefObject<HTMLDivElement | null>;
};

function SidebarEdge({ scrollAreaRef }: SidebarEdgeProps) {
	const { toggleSidebar, isCollapsed } = useBuilderSidebar((state) => ({ toggleSidebar: state.toggleSidebar, isCollapsed: state.isCollapsed }));
	const openRight = useCallback(() => {
		if (isCollapsed("right")) toggleSidebar("right", true);
	}, [isCollapsed, toggleSidebar]);
	const { rightSections = [], chat } = useBuilderHost();
	const mode = useRightModeStore((state) => state.mode);
	const setMode = useRightModeStore((state) => state.setMode);
	const pulse = useRightModeStore((state) => state.pulse);
	const recent = (section: string) => mode === "chat" && pulse.targets.includes(section) && Date.now() - pulse.at < 4000;

	const scrollToSection = useCallback(
		(section: string) => {
			openRight();
			setMode("panel");

			// El panel puede estar montándose (venía del chat): se busca la sección en el cuadro siguiente.
			window.requestAnimationFrame(() => {
				const sectionElement = scrollAreaRef.current?.querySelector(`#sidebar-${section}`);
				sectionElement?.scrollIntoView({ block: "start", inline: "nearest", behavior: "smooth" });
			});
		},
		[openRight, scrollAreaRef, setMode],
	);

	return (
		<BuilderSidebarEdge side="right">
			<div className="no-scrollbar min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden">
				<div className="flex min-h-full flex-col items-center justify-center gap-y-2">
					{chat && (
						<>
							<Button
								size="icon"
								variant={mode === "chat" ? "default" : "ghost"}
								title="Asistente"
								aria-pressed={mode === "chat"}
								onClick={() => {
									openRight();
									setMode("chat");
								}}
							>
								<ChatCircleTextIcon weight="fill" />
							</Button>
							<span aria-hidden="true" className="my-1 h-px w-6 bg-border" />
						</>
					)}
					{rightSections.map((section) => (
						<Button key={section.id} size="icon" variant="ghost" title={section.title} onClick={() => scrollToSection(section.id)}>
							{section.icon}
						</Button>
					))}
					{rightSidebarSections.map((section) => (
						<Button
							key={section}
							size="icon"
							variant="ghost"
							title={getSectionTitle(section)}
							onClick={() => scrollToSection(section)}
							className={cn("relative", recent(section) && "bg-secondary")}
						>
							{getSectionIcon(section)}
							{recent(section) && (
								<span aria-hidden="true" className="absolute top-1 right-1 size-1.5 rounded-full bg-foreground" />
							)}
						</Button>
					))}
				</div>
			</div>
		</BuilderSidebarEdge>
	);
}
