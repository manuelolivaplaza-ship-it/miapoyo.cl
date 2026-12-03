// Adaptado para MiApoyo: el CV vive en el navegador. En vez de sincronizar con la API de
// Reactive Resume, cada cambio llama al manejador que registra MiApoyo (setResumeSyncHandler).
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { WritableDraft } from "immer";
import type { TemporalState } from "zundo";
import { t } from "@lingui/core/macro";
import { debounce } from "es-toolkit";
import isDeepEqual from "fast-deep-equal";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import { temporal } from "zundo";
import { immer } from "zustand/middleware/immer";
import { create } from "zustand/react";
import { useStoreWithEqualityFn } from "zustand/traditional";
import { useRevisionStore } from "@rr-web/builder/-store/revision";

export type Resume = {
	id: string;
	name: string;
	slug: string;
	tags: string[];
	data: ResumeData;
	isLocked: boolean;
	hasPassword?: boolean;
	isPublic?: boolean;
};

type ResumeStoreState = {
	resume: Resume | null;
	resumeId?: string;
	isReady: boolean;
};

type ResumeStoreActions = {
	initialize: (resume: Resume | null) => void;
	reset: () => void;
	updateResumeData: (fn: (draft: WritableDraft<ResumeData>) => void) => void;
	patchResume: (fn: (draft: WritableDraft<Resume>) => void) => void;
	mergeResumeMetadata: (resume: Resume) => void;
};

type ResumeStore = ResumeStoreState & ResumeStoreActions;

type PartializedState = { data: ResumeData | null };

const HISTORY_LIMIT = 100;
const GROUPED_HISTORY_MS = 250;
const SAVE_DEBOUNCE_MS = 400;

let lockedToastId: string | number | undefined;
let syncHandler: ((resume: Resume) => void) | null = null;

/** MiApoyo registra aquí qué hacer con cada versión del CV (guardar el borrador, avisar al editor). */
export function setResumeSyncHandler(handler: ((resume: Resume) => void) | null) {
	syncHandler = handler;
}

const syncResume = debounce((resume: Resume) => {
	try {
		syncHandler?.(resume);
	} catch {
		toast.error(t`Your latest changes could not be saved.`);
	}
}, SAVE_DEBOUNCE_MS);

if (typeof window !== "undefined") window.addEventListener("beforeunload", () => syncResume.flush());

function syncCurrentResume() {
	const resume = useResumeStore.getState().resume;
	if (resume) syncResume(resume);
}

export const useResumeStore = create<ResumeStore>()(
	temporal(
		immer((set, get) => ({
			resume: null,
			resumeId: undefined,
			isReady: false,

			initialize: (resume) => {
				set((state) => {
					state.resume = resume;
					state.resumeId = resume?.id;
					state.isReady = resume !== null;
				});

				useResumeStore.temporal.getState().clear();
			},

			reset: () => {
				set((state) => {
					state.resume = null;
					state.resumeId = undefined;
					state.isReady = false;
				});

				useResumeStore.temporal.getState().clear();
			},

			patchResume: (fn) => {
				set((state) => {
					if (!state.resume) return;
					fn(state.resume as WritableDraft<Resume>);
				});
				syncCurrentResume();
			},

			mergeResumeMetadata: (resume) => {
				set((state) => {
					if (!state.resume || state.resume.id !== resume.id) return;

					state.resume.name = resume.name;
					state.resume.slug = resume.slug;
					state.resume.tags = resume.tags;
					state.resume.isLocked = resume.isLocked;
					state.resume.hasPassword = resume.hasPassword;
					state.resume.isPublic = resume.isPublic;
				});
			},

			updateResumeData: (fn) => {
				const currentResume = get().resume;
				if (!currentResume) return;

				if (currentResume.isLocked) {
					lockedToastId = toast.error(t`This resume is locked and cannot be updated.`, {
						id: lockedToastId,
					});
					return;
				}

				set((state) => {
					if (!state.resume) return;
					fn(state.resume.data as WritableDraft<ResumeData>);
				});

				syncCurrentResume();
			},
		})),
		{
			partialize: (state): PartializedState => ({ data: state.resume?.data ?? null }),
			equality: (pastState, currentState) => isDeepEqual(pastState, currentState),
			limit: HISTORY_LIMIT,
			handleSet: (handleSet) =>
				debounce((state: Parameters<typeof handleSet>[0], replace?: Parameters<typeof handleSet>[1]) => {
					handleSet(state as never, replace as never);
				}, GROUPED_HISTORY_MS) as typeof handleSet,
		},
	),
);

function useTemporalStore<T>(selector: (state: TemporalState<PartializedState>) => T): T {
	return useStoreWithEqualityFn(useResumeStore.temporal, selector);
}

export function useInitializeResumeStore() {
	return useResumeStore((state) => state.initialize);
}

function useResetResumeStore() {
	return useResumeStore((state) => state.reset);
}

export function useMergeResumeMetadata() {
	return useResumeStore((state) => state.mergeResumeMetadata);
}

export function usePatchResume() {
	return useResumeStore((state) => state.patchResume);
}

export function useCurrentBuilderResumeSelector<T>(selector: (resume: Resume) => T): T {
	const selected = useResumeStore((state) => (state.resume ? selector(state.resume) : undefined));
	if (selected === undefined) throw new Error("Resume data is required before rendering this component.");
	return selected;
}

export function useResume(): Resume | undefined {
	return useResumeStore((state) => state.resume ?? undefined);
}

export function useCurrentResume(): Resume {
	const resume = useResume();
	if (!resume) throw new Error("Resume data is required before rendering this component.");
	return resume;
}

export function useResumeData(): ResumeData | undefined {
	return useResumeStore((state) => state.resume?.data);
}

export function useUpdateResumeData() {
	return useResumeStore((state) => state.updateResumeData);
}

export function useResumeHistory() {
	const canUndo = useTemporalStore((state) => state.pastStates.length > 0);
	const canRedo = useTemporalStore((state) => state.futureStates.length > 0);

	const undo = useCallback(() => {
		useResumeStore.temporal.getState().undo();
		syncCurrentResume();
		useRevisionStore.getState().bump();
	}, []);

	const redo = useCallback(() => {
		useResumeStore.temporal.getState().redo();
		syncCurrentResume();
		useRevisionStore.getState().bump();
	}, []);

	return { undo, redo, canUndo, canRedo };
}

export function useResumeCleanup() {
	const reset = useResetResumeStore();

	useEffect(() => {
		return () => {
			syncResume.flush();
			reset();
		};
	}, [reset]);
}
