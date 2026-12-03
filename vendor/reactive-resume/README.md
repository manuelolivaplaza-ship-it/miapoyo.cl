# Reactive Resume en MiApoyo

Editor de CV de [Reactive Resume v5.1.0](https://github.com/reactive-resume/reactive-resume/tree/a43538c919f0b252b41334263b5b9681edfdef5b) (commit `a43538c`), licencia MIT ([LICENSE](LICENSE)). Se usa en `/cv/crear/editor`.

## Qué hay aquí

- `packages/`: copias de `schema`, `utils`, `fonts`, `pdf` (las 14 plantillas) y `ui` del proyecto original, sin cambios salvo finales de línea.
- `web/src/`: la parte del editor de `apps/web/src` (barras laterales, diálogos, vista previa, dock, tiendas). Los imports `@/` pasaron a `@rr-web/`.
- `shims/`: reemplazos de Lingui (la interfaz se traduce en tiempo de ejecución con `es-catalog.json`, generado desde `web/es-ES.po` con `node scripts/reactive-resume/po-to-json.mjs`) y de `next-themes`.
- Los alias están en `tsconfig.json` (`@reactive-resume/*`, `@rr-web/*`, `@lingui/*`).

## Cambios respecto del original

- Sin cuentas ni API: el CV se guarda en `sessionStorage` (`components/resume/reactive-editor.tsx`) y la copia cifrada usa `lib/resume/storage.ts`.
- `web/src/builder/builder.tsx` reemplaza las rutas de TanStack Router. `web/src/host.tsx` conecta el encabezado y la barra derecha con MiApoyo.
- Se quitaron Compartir, Estadísticas, Análisis con IA y los diálogos de cuenta. En su lugar van el asistente y la revisión de MiApoyo.
- La foto se reduce y se guarda dentro del CV (`web/src/libs/picture.ts`).
- El worker de pdf.js se sirve desde `public/vendor/pdfjs/` y las miniaturas desde `public/templates/jpg/`.
- Ajustes visuales: hoja con sombra sobre fondo gris, colores neutros por defecto y textos fijos en español.

## Para actualizar

Reemplazar `packages/` y `web/src/` con la nueva versión, repetir los cambios de la lista anterior y regenerar el catálogo.
