import type { IconName } from "@reactive-resume/schema/icons";
import type { CellComponentProps } from "react-window";
import { t } from "@lingui/core/macro";
import { ProhibitIcon } from "@phosphor-icons/react";
import type Fuse from "fuse.js";
import type { PdfIconPaths } from "@reactive-resume/pdf/icons";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Grid } from "react-window";
import { getLoadedPdfIcons, loadPdfIcons } from "@reactive-resume/pdf/icons";
import { icons } from "@reactive-resume/schema/icons";
import { Button } from "@reactive-resume/ui/components/button";
import { Input } from "@reactive-resume/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@reactive-resume/ui/components/popover";
import { cn } from "@reactive-resume/utils/style";

const columnCount = 8;
const columnWidth = 36;
const rowHeight = 36;

type IconSearchInputProps = {
	value: string;
	onChange: (value: string) => void;
	className?: string;
};

function _IconSearchInput(props: IconSearchInputProps) {
	return (
		<Input
			spellCheck={false}
			inputMode="search"
			value={props.value}
			aria-label={t({
				comment: "Accessible label for icon picker search input",
				message: "Search for an icon",
			})}
			placeholder={t({
				comment: "Placeholder text in icon picker search input",
				message: "Search for an icon",
			})}
			onChange={(e) => props.onChange(e.currentTarget.value)}
			className={cn("rounded-none border-0 focus-visible:ring-0", props.className)}
		/>
	);
}

const IconSearchInput = memo(_IconSearchInput);

IconSearchInput.displayName = "IconSearchInput";

// MiApoyo: la hoja de estilos de @phosphor-icons/web (clases "ph ph-*") no se carga en MiApoyo. Los íconos se
// dibujan como SVG con los mismos trazados "regular" que usa el PDF (public/vendor/pdf-icons/regular.json).
function useIconPaths() {
	const [paths, setPaths] = useState<PdfIconPaths | null>(getLoadedPdfIcons);

	useEffect(() => {
		if (paths) return;

		let cancelled = false;
		loadPdfIcons().then(
			(loaded) => {
				if (!cancelled) setPaths(loaded);
			},
			() => {},
		);

		return () => {
			cancelled = true;
		};
	}, [paths]);

	return paths;
}

function PhosphorIcon({ name, paths, className }: { name: string; paths: PdfIconPaths | null; className?: string }) {
	const d = name && paths && Object.hasOwn(paths, name) ? paths[name] : undefined;

	return (
		<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" className={cn("size-4 shrink-0", className)}>
			{d ? <path d={d} /> : null}
		</svg>
	);
}

type IconCellComponentProps = CellComponentProps & {
	icons: IconName[];
	paths: PdfIconPaths | null;
	onChange: (icon: IconName) => void;
};

function IconCellComponent({ columnIndex, rowIndex, style, icons, paths, onChange }: IconCellComponentProps) {
	const index = rowIndex * columnCount + columnIndex;
	const icon = icons[index];

	return (
		<button
			type="button"
			title={icon}
			style={style}
			tabIndex={-1}
			onClick={() => onChange(icon)}
			className="flex size-full items-center justify-center hover:bg-accent"
		>
			{icon ? <PhosphorIcon name={icon} paths={paths} /> : <ProhibitIcon />}
		</button>
	);
}

// MiApoyo: fuse.js se descarga recién con la primera búsqueda. Mientras llega, se filtra por coincidencia simple.
function useIconSearch(query: string) {
	const [fuse, setFuse] = useState<Fuse<IconName> | null>(null);
	const hasQuery = query.trim() !== "";

	useEffect(() => {
		if (!hasQuery || fuse) return;

		let cancelled = false;
		import("fuse.js").then(
			({ default: Fuse }) => {
				if (!cancelled) setFuse(new Fuse(icons, { threshold: 0.35 }));
			},
			() => {},
		);

		return () => {
			cancelled = true;
		};
	}, [hasQuery, fuse]);

	const search = useCallback(
		(query: string): IconName[] => {
			if (!query.trim()) return Array.from(icons);
			if (!fuse) {
				const needle = query.trim().toLowerCase();
				return icons.filter((icon) => icon !== "" && icon.includes(needle));
			}
			return fuse.search(query).map((result) => result.item);
		},
		[fuse],
	);

	return search;
}

type IconPickerProps = Omit<React.ComponentProps<typeof Button>, "value" | "onChange"> & {
	value: string;
	onChange: (icon: string) => void;
	popoverProps?: React.ComponentProps<typeof Popover>;
};

export function IconPicker({ value, onChange, popoverProps, ...props }: IconPickerProps) {
	const [search, setSearch] = useState("");
	const searchIcons = useIconSearch(search);
	const iconPaths = useIconPaths();

	const searchedIcons = useMemo(() => searchIcons(search), [search, searchIcons]);
	const rowCount = useMemo(() => Math.ceil(searchedIcons.length / columnCount), [searchedIcons]);

	return (
		<Popover {...popoverProps}>
			<PopoverTrigger
				render={
					<Button size="icon" variant="outline" {...props}>
						<PhosphorIcon name={value} paths={iconPaths} />
					</Button>
				}
			/>

			<PopoverContent align="start" className="h-[326px] w-[290px] gap-0 p-0">
				<IconSearchInput value={search} onChange={setSearch} />

				<div className="size-[290px]">
					<Grid
						key={search}
						rowCount={rowCount}
						rowHeight={rowHeight}
						columnCount={columnCount}
						columnWidth={columnWidth}
						cellComponent={IconCellComponent}
						cellProps={{ icons: searchedIcons, paths: iconPaths, onChange }}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
}
