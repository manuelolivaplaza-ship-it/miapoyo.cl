// Encabezado del editor de Reactive Resume, adaptado a MiApoyo: el ícono de inicio vuelve a
// MiApoyo, «Eliminar» borra el borrador local y a la derecha van las acciones de MiApoyo.
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import {
	CaretDownIcon,
	HouseSimpleIcon,
	LockSimpleIcon,
	LockSimpleOpenIcon,
	PencilSimpleLineIcon,
	SidebarSimpleIcon,
	TrashSimpleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@reactive-resume/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@reactive-resume/ui/components/dropdown-menu";
import { useCurrentResume, usePatchResume } from "@rr-web/components/resume/use-resume";
import { useDialogStore } from "@rr-web/dialogs/store";
import { useConfirm } from "@rr-web/hooks/use-confirm";
import { useBuilderHost } from "@rr-web/host";
import { useBuilderSidebar } from "../-store/sidebar";

export function BuilderHeader() {
	const resume = useCurrentResume();
	const name = resume.name;
	const isLocked = resume.isLocked;
	const toggleSidebar = useBuilderSidebar((state) => state.toggleSidebar);
	const { homeHref, homeLabel, headerActions } = useBuilderHost();

	return (
		<div className="absolute inset-x-0 top-0 z-50 flex h-14 items-center justify-between gap-2 border-b bg-popover px-1.5">
			<div className="flex shrink-0 items-center gap-x-1">
				<Button size="icon" variant="ghost" onClick={() => toggleSidebar("left")}>
					<SidebarSimpleIcon />
					<span className="sr-only">
						<Trans comment="Screen-reader label for opening or closing the left sidebar in resume builder">
							Toggle left sidebar
						</Trans>
					</span>
				</Button>
				<Link
					href="/"
					aria-label="MiApoyo, ir al inicio"
					className="hidden h-9 items-center px-1.5 font-semibold text-[0.9375rem] tracking-tight sm:inline-flex"
				>
					Mi<span className="ink ml-px">Apoyo</span>
				</Link>
			</div>

			<div className="flex min-w-0 items-center gap-x-1">
				<Button
					size="icon"
					variant="ghost"
					aria-label={homeLabel}
					title={homeLabel}
					nativeButton={false}
					render={
						<Link href={homeHref} prefetch={false}>
							<HouseSimpleIcon />
						</Link>
					}
				/>
				<span className="me-2.5 text-muted-foreground">/</span>
				<h2 className="min-w-0 flex-1 truncate font-medium">{name}</h2>
				{isLocked && <LockSimpleIcon className="ms-2 shrink-0 text-muted-foreground" />}
				<BuilderHeaderDropdown />
			</div>

			<div className="flex shrink-0 items-center gap-x-1">
				{headerActions}
				<Button size="icon" variant="ghost" onClick={() => toggleSidebar("right")}>
					<SidebarSimpleIcon className="-scale-x-100" />
					<span className="sr-only">
						<Trans comment="Screen-reader label for opening or closing the right sidebar in resume builder">
							Toggle right sidebar
						</Trans>
					</span>
				</Button>
			</div>
		</div>
	);
}

function BuilderHeaderDropdown() {
	const confirm = useConfirm();
	const { openDialog } = useDialogStore();
	const { onDelete } = useBuilderHost();

	const resume = useCurrentResume();
	const patchResume = usePatchResume();
	const { id, name, slug, tags, isLocked } = resume;

	const handleUpdate = () => {
		openDialog("resume.update", { id, name, slug, tags });
	};

	const handleToggleLock = async () => {
		if (!isLocked) {
			const confirmation = await confirm(t`Are you sure you want to lock this resume?`, {
				description: t`When locked, the resume cannot be updated or deleted.`,
			});

			if (!confirmation) return;
		}

		patchResume((draft) => {
			draft.isLocked = !isLocked;
		});
	};

	const handleDelete = async () => {
		const confirmation = await confirm(t`Are you sure you want to delete this resume?`, {
			description: t`This action cannot be undone.`,
		});

		if (!confirmation) return;

		onDelete();
		toast.success(t`Your resume has been deleted successfully.`);
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button size="icon" variant="ghost" aria-label={t`Update`}>
						<CaretDownIcon />
					</Button>
				}
			/>

			<DropdownMenuContent>
				<DropdownMenuItem disabled={isLocked} onClick={handleUpdate}>
					<PencilSimpleLineIcon className="me-2" />
					<Trans>Update</Trans>
				</DropdownMenuItem>

				<DropdownMenuItem onClick={handleToggleLock}>
					{isLocked ? <LockSimpleOpenIcon className="me-2" /> : <LockSimpleIcon className="me-2" />}
					{isLocked ? <Trans>Unlock</Trans> : <Trans>Lock</Trans>}
				</DropdownMenuItem>

				<DropdownMenuSeparator />

				<DropdownMenuItem variant="destructive" disabled={isLocked} onClick={handleDelete}>
					<TrashSimpleIcon className="me-2" />
					<Trans>Delete</Trans>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
