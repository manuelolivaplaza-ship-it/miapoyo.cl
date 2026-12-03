export function getReadableErrorMessage(error: unknown, fallback: string): string {
	if (typeof error === "string" && error) return error;
	if (error instanceof Error && error.message) return error.message;
	return fallback;
}

type ErrorMessageByCode = Record<string, string>;

export function getOrpcErrorMessage(
	error: unknown,
	options: {
		fallback: string;
		byCode?: ErrorMessageByCode;
		allowServerMessage?: boolean;
	},
): string {
	const code = (error as { code?: unknown } | null)?.code;
	if (typeof code !== "string") return getReadableErrorMessage(error, options.fallback);

	const mappedMessage = options.byCode?.[code];
	if (mappedMessage) return mappedMessage;

	if (options.allowServerMessage && error instanceof Error && error.message) return error.message;
	return options.fallback;
}

export function getResumeErrorMessage(error: unknown): string {
	return getOrpcErrorMessage(error, {
		byCode: {
			RESUME_SLUG_ALREADY_EXISTS: "A resume with this slug already exists.",
			RESUME_LOCKED: "This resume is locked. Unlock it first to make changes.",
		},
		fallback: "Something went wrong. Please try again.",
	});
}
