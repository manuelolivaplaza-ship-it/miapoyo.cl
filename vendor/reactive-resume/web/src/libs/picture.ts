// MiApoyo: la foto del CV no se sube a un servidor. Se reduce a 600 px por lado y se guarda como
// imagen JPEG dentro del propio CV, para que el borrador siga siendo liviano.
const MAX_SIDE = 600;
const MAX_BYTES = 8 * 1024 * 1024;

export async function readPictureAsDataUrl(file: File): Promise<string> {
	if (!file.type.startsWith("image/") || file.size > MAX_BYTES) throw new Error("invalid-picture");

	const bitmap = await createImageBitmap(file);
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);

	const context = canvas.getContext("2d");
	if (!context) throw new Error("canvas-unavailable");
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();

	return canvas.toDataURL("image/jpeg", 0.86);
}
